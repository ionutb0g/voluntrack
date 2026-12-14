import { expect, it } from "vite-plus/test";
import { conflictingShift } from "./conflicts.ts";
import type { ApplicationStatus } from "#lib/types.ts";
import type { ShiftRow } from "./mock/db.ts";

function row(id: string, start: number, end: number): ShiftRow {
    return {
        id,
        activityId: id,
        startsAt: new Date(start),
        endsAt: new Date(end),
        capacity: 2,
        confirmedCount: 0,
        waitlistCount: 0,
    };
}
const existing = row("one", 10, 20);
function conflict(start: number, end: number, status: ApplicationStatus = "pending") {
    return conflictingShift(
        row("two", start, end),
        [existing],
        new Map([["one", { status, waitlistPosition: null }]]),
    );
}
it("rejects partial, identical and nested overlaps across activities", () => {
    expect(conflict(5, 11, "confirmed")).toBe(existing);
    expect(conflict(19, 25, "waitlisted")).toBe(existing);
    expect(conflict(10, 20)).toBe(existing);
    expect(conflict(11, 19)).toBe(existing);
    expect(conflict(5, 25)).toBe(existing);
});
it("allows adjacent shifts and ignores inactive applications", () => {
    expect(conflict(5, 10)).toBeUndefined();
    expect(conflict(20, 25)).toBeUndefined();
    expect(conflict(10, 20, "withdrawn")).toBeUndefined();
    expect(conflict(10, 20, "declined")).toBeUndefined();
});
