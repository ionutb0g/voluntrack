import { expect, it } from "vite-plus/test";
import { giveFeedback, attendanceAt, earnedGems, updateAttendance } from "./attendance.ts";
import { clockInPhase } from "./clock-in.ts";

const minute = 60000;
const start = Date.UTC(2026, 1, 1, 10);
const end = start + 95 * minute;
const shift = { startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() };
const request = (now: number) => updateAttendance(null, { kind: "request" }, start, end, now);

it("accepts requests from five minutes before start but only accrues validated time", () => {
    expect(() => request(start - 5 * minute - 1)).toThrow();
    const pending = request(start - 5 * minute);
    expect(clockInPhase({ ...shift, attendance: pending }, start)).toEqual({ phase: "pending" });
    expect(earnedGems(pending)).toBe(0);
    expect(() => updateAttendance(pending, { kind: "finish" }, start, end, start)).toThrow();
    const valid = updateAttendance(
        pending,
        { kind: "validate", start },
        start,
        end,
        start - minute,
    );
    expect(clockInPhase({ ...shift, attendance: valid }, start - minute)).toEqual({
        phase: "on-shift",
        msOnShift: 0,
    });
    expect(clockInPhase({ ...shift, attendance: valid }, end)).toEqual({ phase: "done" });
    const finished = attendanceAt(valid, end, end + minute);
    expect(finished.clockedOutAt).toBe(shift.endsAt);
    expect(earnedGems(finished)).toBe(10);
    expect(earnedGems(attendanceAt(finished, end, end + 2 * minute))).toBe(10);
});

it("allows retry after rejection and bounds edits by the request and validation times", () => {
    const rejected = updateAttendance(request(start), { kind: "reject" }, start, end, start);
    const pending = updateAttendance(rejected, { kind: "request" }, start, end, start + minute);
    const now = start + 5 * minute;
    for (const invalid of [start, now + 1, NaN])
        expect(() =>
            updateAttendance(pending, { kind: "validate", start: invalid }, start, end, now),
        ).toThrow();
    const active = updateAttendance(pending, { kind: "validate", start: now }, start, end, now);
    const edited = updateAttendance(
        active,
        { kind: "edit", start: start + minute },
        start,
        end,
        now,
    );
    const done = updateAttendance(edited, { kind: "finish" }, start, end, start + 11 * minute);
    expect(earnedGems(done)).toBe(1);
    expect(() => updateAttendance(done, { kind: "edit", start: now }, start, end, now)).toThrow();
    expect(() => updateAttendance(active, { kind: "edit", start: now }, start, end, end)).toThrow();
    expect(earnedGems(attendanceAt(pending, end, end))).toBe(0);
});

it("accepts only the first feedback after checkout and caps deductions at the attendance award", () => {
    const active = updateAttendance(request(start), { kind: "validate", start }, start, end, start);
    expect(() => giveFeedback(active, "positive", "ioana", start)).toThrow();
    const short = updateAttendance(active, { kind: "finish" }, start, end, start + minute);
    const negative = giveFeedback(short, "negative", "ioana", end);
    expect(negative.feedback?.gems).toBe(-1);
    expect(() => giveFeedback(negative, "positive", "mihai", end)).toThrow();
    expect(giveFeedback(short, "positive", "mihai", end).feedback?.gems).toBe(10);
    expect(
        giveFeedback(
            { ...short, clockedOutAt: new Date(start + 120 * minute).toISOString() },
            "negative",
            "mihai",
            end,
        ).feedback?.gems,
    ).toBe(-10);
});
