import type { Attendance, FeedbackVote } from "./types.ts";
import { CLOCK_IN_OPENS_BEFORE_MS } from "./clock-in.ts";
import { shiftGems } from "./gems.ts";

export type AttendanceAction =
    | { kind: "request" | "reject" | "finish" }
    | { kind: "validate" | "edit"; start: number };

export function updateAttendance(
    previous: Attendance | null,
    action: AttendanceAction,
    start: number,
    end: number,
    now: number,
): Attendance {
    if (now >= end || now < start - CLOCK_IN_OPENS_BEFORE_MS || previous?.clockedOutAt)
        throw new Error("Tura nu permite pontarea acum.");
    const at = new Date(now).toISOString();
    if (action.kind === "request" && (!previous || previous.rejected))
        return { requestedAt: at, rejected: false, clockedInAt: null, clockedOutAt: null };
    if (!previous || previous.rejected) throw new Error("Nu există o cerere activă.");
    const active = !!previous.clockedInAt;
    if (action.kind === "reject" && !active) return { ...previous, rejected: true };
    if (action.kind === "finish" && active) return { ...previous, clockedOutAt: at };
    if ((action.kind === "validate" && !active) || (action.kind === "edit" && active)) {
        const earliest = Math.max(start, Date.parse(previous.requestedAt));
        if (
            !Number.isFinite(action.start) ||
            action.start < earliest ||
            action.start > Math.max(now, start)
        )
            throw new Error("Alege o oră între începutul eligibil și ora curentă.");
        return { ...previous, clockedInAt: new Date(action.start).toISOString() };
    }
    throw new Error("Pontajul a fost deja actualizat.");
}

export function attendanceAt(record: Attendance, end: number, now: number): Attendance {
    if (record.clockedInAt && !record.clockedOutAt && now >= end)
        return { ...record, clockedOutAt: new Date(end).toISOString() };
    return record;
}

export function earnedGems(record: Attendance) {
    return record.clockedInAt && record.clockedOutAt
        ? shiftGems(Date.parse(record.clockedOutAt) - Date.parse(record.clockedInAt))
        : 0;
}

export function feedbackGems(record: Attendance, vote: FeedbackVote) {
    return vote === "positive" ? 10 : -Math.min(10, earnedGems(record));
}

export function giveFeedback(
    record: Attendance | null,
    vote: FeedbackVote,
    coordinatorId: string,
    now: number,
): Attendance {
    if (!record || !earnedGems(record))
        throw new Error("Feedbackul necesită o tură finalizată cu timp lucrat.");
    if (record.feedback)
        throw new Error("Un coordonator a oferit deja feedback pentru această tură.");
    return {
        ...record,
        feedback: {
            vote,
            coordinatorId,
            createdAt: new Date(now).toISOString(),
            gems: feedbackGems(record, vote),
        },
    };
}
