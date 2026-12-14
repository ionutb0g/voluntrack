import { currentAccount } from "./auth.ts";
import { readAttendance } from "./attendance.ts";
import { activities, applicantsFor, shifts } from "./mock/db.ts";
import { assignedIds } from "./mock/invitations.ts";
import { changeChallenges, type Challenge, type ChallengeChange } from "#lib/challenges.ts";

const prefix = "voluntrack.challenges.";

export function challengesFor(activityId: string): Challenge[] {
    return JSON.parse(localStorage.getItem(prefix + activityId) ?? "[]");
}

export function eligibleVolunteers(activityId: string) {
    const people = new Map<string, string>();
    for (const shift of shifts) {
        if (shift.activityId !== activityId) continue;
        for (const p of applicantsFor(shift.id)) {
            if (p.status !== "confirmed") continue;
            const record = readAttendance(shift.id, p.id);
            if (record?.clockedInAt && !record.rejected) people.set(p.id, p.name);
        }
    }
    return Array.from(people, ([id, name]) => ({ id, name }));
}

export async function manageChallenge(activityId: string, change: ChallengeChange) {
    const key = prefix + activityId;
    if (!navigator.locks)
        throw new Error("Folosește HTTPS sau localhost pentru a gestiona provocările.");
    await navigator.locks.request(key, () => {
        const account = currentAccount();
        const activity = activities[activityId];
        if (
            !activity ||
            account?.accountType !== "volunteer" ||
            !account.coordinatorOrganizations.some((org) => org.id === activity.orgId) ||
            !assignedIds(activity).includes(account.id)
        )
            throw new Error("Nu coordonezi această activitate.");
        const eligible =
            change.kind === "award" ? eligibleVolunteers(activityId).map((p) => p.id) : [];
        const next = changeChallenges(
            challengesFor(activityId),
            activity.challengeBudget ?? 0,
            change,
            account.id,
            new Set(eligible),
        );
        localStorage.setItem(key, JSON.stringify(next));
    });
}

export function watchChallenges(refresh: () => void) {
    function sync(event: StorageEvent) {
        if (event.key?.startsWith(prefix)) refresh();
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
}
