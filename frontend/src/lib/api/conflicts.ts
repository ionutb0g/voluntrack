import type { ApplicationStatus } from "#lib/types.ts";
import type { ApplicationRow, ShiftRow } from "./mock/db.ts";

export function activeApplication(status?: ApplicationStatus) {
    return status === "pending" || status === "confirmed" || status === "waitlisted";
}

export function conflictingShift(
    candidate: ShiftRow,
    schedule: ShiftRow[],
    applications: ReadonlyMap<string, ApplicationRow>,
) {
    // Half-open intervals let a shift start exactly when another ends.
    return schedule.find(
        (other) =>
            other.id !== candidate.id &&
            other.startsAt < candidate.endsAt &&
            candidate.startsAt < other.endsAt &&
            activeApplication(applications.get(other.id)?.status),
    );
}
