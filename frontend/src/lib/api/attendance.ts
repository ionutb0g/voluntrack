import { currentAccount } from "./auth.ts";
import { activities, applicantsFor, organisations, shifts } from "./mock/db.ts";
import { assignedIds } from "./mock/invitations.ts";
import { loadPublications } from "./mock/publications.ts";
import {
    attendanceAt,
    earnedGems,
    giveFeedback,
    updateAttendance,
    type AttendanceAction,
} from "#lib/attendance.ts";
import type { Attendance, FeedbackVote } from "#lib/types.ts";

const prefix = "voluntrack.attendance.";
const key = (userId: string, shiftId: string) => prefix + userId + ":" + shiftId;

export function readAttendance(shiftId: string, userId: string) {
    const saved = localStorage.getItem(key(userId, shiftId));
    if (!saved) return null;
    const { record, end }: { record: Attendance; end: number } = JSON.parse(saved);
    return attendanceAt(record, end, Date.now());
}

export type AttendanceCommand = AttendanceAction | { kind: "feedback"; vote: FeedbackVote };

export async function recordAttendance(
    shiftId: string,
    action: AttendanceCommand,
    target?: string,
) {
    await loadPublications();
    function write() {
        const account = currentAccount();
        const shift = shifts.find((s) => s.id === shiftId);
        if (!shift || account?.accountType !== "volunteer")
            throw new Error("Tura nu este disponibilă.");
        const activity = activities[shift.activityId];
        const userId = target ?? account.id;
        const assigned = assignedIds(activity);
        if (target !== undefined) {
            if (
                action.kind === "request" ||
                !assigned.includes(account.id) ||
                !account.coordinatorOrganizations.some((org) => org.id === activity.orgId)
            )
                throw new Error("Nu coordonezi această activitate.");
        } else if (action.kind !== "request" && action.kind !== "finish")
            throw new Error("Acțiune nepermisă.");
        if (
            assigned.includes(userId) ||
            !applicantsFor(shiftId).some((p) => p.id === userId && p.status === "confirmed")
        )
            throw new Error("Voluntarul nu este confirmat pentru această tură.");
        const end = shift.endsAt.getTime();
        const current = readAttendance(shiftId, userId);
        const record =
            action.kind === "feedback"
                ? giveFeedback(current, action.vote, account.id, Date.now())
                : updateAttendance(current, action, shift.startsAt.getTime(), end, Date.now());
        localStorage.setItem(key(userId, shiftId), JSON.stringify({ record, end }));
        return record;
    }
    // A racing vote must re-read the record while holding the same lock as checkout.
    if (action.kind === "feedback" && !navigator.locks)
        throw new Error("Feedbackul necesită un browser cu Web Locks pe HTTPS sau localhost.");
    return navigator.locks ? navigator.locks.request(prefix + shiftId, write) : write();
}

export async function balances() {
    await loadPublications();
    const account = currentAccount();
    if (account?.accountType !== "volunteer") return [];
    type Entry = { title: string; at: string; attendance: number; feedback: number };
    const totals = new Map<string, { id: string; name: string; gems: number; entries: Entry[] }>();
    for (const shift of shifts) {
        const record = readAttendance(shift.id, account.id);
        if (!record?.clockedOutAt) continue;
        const attendance = earnedGems(record);
        if (!attendance) continue;
        const feedback = record.feedback?.gems ?? 0;
        const { orgId: id, title } = activities[shift.activityId];
        const balance = totals.get(id) ?? {
            id,
            name: organisations[id].name,
            gems: 0,
            entries: [] as Entry[],
        };
        balance.gems += attendance + feedback;
        balance.entries.push({ title, at: record.clockedOutAt, attendance, feedback });
        totals.set(id, balance);
    }
    for (const balance of totals.values()) balance.entries.sort((a, b) => b.at.localeCompare(a.at));
    return [...totals.values()];
}

// Resolve end times on read too, so no running tab is needed for automatic checkout.
export function watchAttendance(refresh: () => void) {
    let last = Date.now();
    function tick() {
        const now = Date.now();
        const ended = shifts.some((s) => s.endsAt.getTime() > last && s.endsAt.getTime() <= now);
        last = now;
        if (ended) refresh();
    }
    function sync(event: StorageEvent) {
        if (event.key?.startsWith(prefix)) refresh();
    }
    const timer = setInterval(tick, 1000);
    window.addEventListener("storage", sync);
    return () => {
        clearInterval(timer);
        window.removeEventListener("storage", sync);
    };
}
