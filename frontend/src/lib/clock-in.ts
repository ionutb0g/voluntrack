// Clock-in rules, shared by the floating button and the shift drawer.
import type { Shift } from "#lib/types.ts";

type TimedShift = Pick<Shift, "startsAt" | "endsAt" | "attendance">;

/** The button shows a countdown from this long before the start. */
export const COUNTDOWN_FROM_MS = 60 * 60_000;
/** Clock-in opens this long before the start (and stays open until the end). */
export const CLOCK_IN_OPENS_BEFORE_MS = 5 * 60_000;

export type ClockInPhase =
    /** More than an hour before the start: inactive. */
    | { phase: "later" }
    /** Under an hour, but clock-in isn't open yet: inactive, with a countdown. */
    | { phase: "countdown"; msUntilStart: number }
    /** Clock-in is open (5 min before start until the end). */
    | { phase: "open"; msUntilStart: number }
    | { phase: "pending" }
    /** Checked in, not out yet. */
    | { phase: "on-shift"; msOnShift: number }
    /** Checked out, or the shift ended. */
    | { phase: "done" };

export function clockInPhase(shift: TimedShift, now: number): ClockInPhase {
    const start = new Date(shift.startsAt).getTime();
    const end = new Date(shift.endsAt).getTime();
    const att = shift.attendance;
    if (att?.clockedOutAt || now >= end) return { phase: "done" };
    if (att?.clockedInAt)
        return { phase: "on-shift", msOnShift: Math.max(0, now - Date.parse(att.clockedInAt)) };
    if (att && !att.rejected) return { phase: "pending" };
    const msUntilStart = start - now;
    if (msUntilStart <= CLOCK_IN_OPENS_BEFORE_MS) return { phase: "open", msUntilStart };
    if (msUntilStart <= COUNTDOWN_FROM_MS) return { phase: "countdown", msUntilStart };
    return { phase: "later" };
}

/** 0–100 share of the shift's planned time that has passed; null before it starts. */
export function shiftProgress(shift: Pick<Shift, "startsAt" | "endsAt">, now: number) {
    const start = new Date(shift.startsAt).getTime();
    const end = new Date(shift.endsAt).getTime();
    if (now < start) return null;
    return Math.min(100, ((now - start) / (end - start)) * 100);
}
