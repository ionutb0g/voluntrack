import { challengesFor } from "./challenges.ts";
import { readAttendance } from "./attendance.ts";
import { acceptedCoordinators, assignedIds } from "./mock/invitations.ts";
import { activeApplication, conflictingShift } from "./conflicts.ts";
import { loadPublications } from "./mock/publications.ts";
import { shiftGems } from "#lib/gems.ts";
// Activity API. Mocked for now; each function notes the endpoint it stands in for,
// so swapping to fetch() later doesn't change any component.
import { currentAccount } from "./auth.ts";
import type { ActivityCard, ActivityDetail, MyApplication, Shift } from "#lib/types.ts";
import {
    activities,
    changeApplication,
    applicantsFor,
    writeApplication,
    myApplications,
    organisationProfiles,
    organisations,
    people,
    shifts,
    unreadUpdates,
    type ShiftRow,
} from "./mock/db.ts";

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

export function toShift(row: ShiftRow): Shift {
    const app = myApplications.get(row.id);
    const conflict = conflictingShift(row, shifts, myApplications);
    return {
        id: row.id,
        startsAt: row.startsAt.toISOString(),
        endsAt: row.endsAt.toISOString(),
        capacity: row.capacity,
        spotsLeft: Math.max(0, row.capacity - row.confirmedCount),
        gems: shiftGems(row.endsAt.getTime() - row.startsAt.getTime()),
        conflict: conflict
            ? {
                  title: activities[conflict.activityId].title,
                  startsAt: conflict.startsAt.toISOString(),
                  endsAt: conflict.endsAt.toISOString(),
              }
            : null,
        myApplication: app ? { ...app } : null,
        attendance: readAttendance(row.id, currentAccount()?.id ?? ""),
    };
}

/**
 * GET /api/activities/?cursor=…  (no pagination in the mock yet)
 * Activities that still have upcoming shifts, sorted by their next open shift
 * (one with free spots), then by their next shift at all.
 */
export async function getActivities(includePast = false): Promise<ActivityCard[]> {
    await Promise.all([delay(), loadPublications()]);
    const now = Date.now();
    const cards = Object.values(activities).flatMap((a) => {
        const own = shifts
            .filter((s) => s.activityId === a.id && (includePast || s.endsAt.getTime() > now))
            .sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime());
        if (!own.length) return [];
        const org = organisations[a.orgId];
        const nextOpen = own.find((s) => s.confirmedCount < s.capacity) ?? own[0];
        const card: ActivityCard = {
            id: a.id,
            title: a.title,
            description: a.description,
            imageUrl: a.imageUrl,
            distanceKm: a.distanceKm,
            organisation: { id: org.id, name: org.name, logoUrl: org.logoUrl },
            likes: organisationProfiles[org.id]?.likes ?? 0,
            startsAt: own[0].startsAt.toISOString(),
            endsAt: new Date(Math.max(...own.map((s) => s.endsAt.getTime()))).toISOString(),
            shiftsCount: own.length,
            maxGems: own.reduce(
                (sum, s) => sum + shiftGems(s.endsAt.getTime() - s.startsAt.getTime()),
                0,
            ),
        };
        return [{ card, sortKey: nextOpen.startsAt.getTime() }];
    });
    return cards.sort((x, y) => x.sortKey - y.sortKey).map((c) => c.card);
}

/** GET /api/organisations/:id/activities/ — only assigned activities for coordinators. */
export async function getWorkspace(orgId: string) {
    const account = currentAccount();
    if (!account) return null;
    const owner = account.accountType === "organisation";
    if (
        owner
            ? account.organisationId !== orgId
            : !account.coordinatorOrganizations.some((org) => org.id === orgId)
    )
        return null;
    const cards = await getActivities(true);
    const assigned = cards.filter(
        (card) =>
            card.organisation.id === orgId &&
            (owner || assignedIds(activities[card.id]).includes(account.id)),
    );
    const ids = new Set(assigned.map((card) => card.id));
    const schedule = shifts
        .filter((row) => ids.has(row.activityId))
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
        .map((row) => ({
            ...row,
            startsAt: row.startsAt.toISOString(),
            endsAt: row.endsAt.toISOString(),
            pendingCount: applicantsFor(row.id).filter((a) => a.status === "pending").length,
            title: activities[row.activityId].title,
            locationName: activities[row.activityId].locationName,
        }));
    return { id: orgId, name: organisations[orgId].name, activities: assigned, schedule };
}

/** GET /api/activities/:id/ */
export async function getActivity(id: string): Promise<ActivityDetail | null> {
    await Promise.all([delay(), loadPublications()]);
    const a = activities[id];
    if (!a) return null;
    const org = organisations[a.orgId];
    const accepted = acceptedCoordinators(a.orgId);
    const userId = currentAccount()?.id;
    return {
        id: a.id,
        title: a.title,
        description: a.description,
        imageUrl: a.imageUrl,
        locationName: a.locationName,
        distanceKm: a.distanceKm,
        organisation: { ...org },
        challengeBudget: a.challengeBudget ?? 0,
        challenges: challengesFor(id).map(({ id, title, description, gems, awards }) => ({
            id,
            title,
            description,
            gems,
            completed: awards.some((a) => a.userId === userId),
        })),
        isCoordinator: assignedIds(a).includes(currentAccount()?.id ?? ""),
        coordinators: assignedIds(a).map((pid) => ({
            ...(people[pid] ?? accepted.find((person) => person.id === pid)!),
        })),
        shifts: shifts
            .filter((s) => s.activityId === id)
            .sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime())
            .map(toShift),
        unreadUpdates: unreadUpdates[a.id] ?? 0,
    };
}

/** POST /api/shifts/:id/apply/ — full shifts put the volunteer on the waitlist. */
export async function applyToShift(shiftId: string): Promise<MyApplication> {
    const account = currentAccount();
    if (account?.accountType !== "volunteer") throw new Error("Ai nevoie de un cont de voluntar.");
    const row = shifts.find((s) => s.id === shiftId);
    if (!row || row.endsAt.getTime() <= Date.now())
        throw new Error("Tura nu mai este disponibilă.");
    if (assignedIds(activities[row.activityId]).includes(account.id)) {
        throw new Error("Nu te poți înscrie la o activitate pe care o coordonezi.");
    }
    return changeApplication(shiftId, () => {
        if (activeApplication(myApplications.get(row.id)?.status)) {
            throw new Error("Ai aplicat deja la această tură.");
        }
        const conflict = conflictingShift(row, shifts, myApplications);
        if (conflict)
            throw new Error(`Tura se suprapune cu „${activities[conflict.activityId].title}”.`);
        const full = row.confirmedCount >= row.capacity;
        const app: MyApplication = full
            ? { status: "waitlisted", waitlistPosition: row.waitlistCount + 1 }
            : { status: "pending", waitlistPosition: null };
        return app;
    });
}

/** POST /api/shifts/:id/withdraw/ */
export async function withdrawFromShift(shiftId: string): Promise<void> {
    await delay(400);
    if (!myApplications.has(shiftId)) return;
    await changeApplication(shiftId, () => {
        const status = myApplications.get(shiftId)?.status;
        if (status !== "pending" && status !== "waitlisted")
            throw new Error("Cererea a fost deja procesată.");
        return { status: "withdrawn", waitlistPosition: null };
    });
}

function managedShift(orgId: string, activityId: string, shiftId: string) {
    const account = currentAccount();
    const activity = activities[activityId];
    if (
        account?.accountType !== "volunteer" ||
        !account.coordinatorOrganizations.some((org) => org.id === orgId) ||
        activity?.orgId !== orgId ||
        !assignedIds(activity).includes(account.id)
    )
        return;
    return shifts.find((s) => s.id === shiftId && s.activityId === activityId);
}

export function getApplicants(orgId: string, activityId: string, shiftId: string) {
    if (!managedShift(orgId, activityId, shiftId)) return null;
    return applicantsFor(shiftId).map((p) => ({ ...p, attendance: readAttendance(shiftId, p.id) }));
}

export async function reviewApplication(
    orgId: string,
    activityId: string,
    shiftId: string,
    userId: string,
    decision: "confirmed" | "declined",
) {
    return writeApplication(userId, shiftId, (apps) => {
        const row = managedShift(orgId, activityId, shiftId);
        if (!row || row.endsAt.getTime() <= Date.now())
            throw new Error("Nu poți gestiona această tură.");
        const status = apps.get(shiftId)?.status;
        if (status !== "pending" && status !== "waitlisted")
            throw new Error("Cererea nu mai este disponibilă.");
        if (decision === "confirmed") {
            if (row.confirmedCount >= row.capacity)
                throw new Error("Nu mai sunt locuri disponibile.");
            if (assignedIds(activities[activityId]).includes(userId))
                throw new Error("Voluntarul coordonează această activitate.");
            if (conflictingShift(row, shifts, apps))
                throw new Error("Voluntarul are o tură suprapusă.");
        }
        return { status: decision, waitlistPosition: null };
    });
}
