import { watchAttendance } from "./attendance.ts";
import { watchChallenges, challengesFor, eligibleVolunteers } from "./challenges.ts";
import { onApplicationsChanged } from "./mock/db.ts";
import { onPublication } from "./mock/publications.ts";
export * from "./auth.ts";
export * from "./activities.ts";
export * from "./attendance.ts";
export * from "./challenges.ts";
export * from "./invitations.ts";
export * from "./organisation.ts";
export * from "./profiles.ts";
export * from "./publishing.ts";
export * from "./rewards.ts";
export * from "./shifts.ts";
export {
    pendingInvitations as sentInvitations,
    pendingInvitations as receivedInvitations,
} from "./invitations.ts";
export function challengeBoard(id: string) {
    return { challenges: challengesFor(id), eligible: eligibleVolunteers(id) };
}
export function watchChanges(refresh: () => void) {
    const stops = [
        watchAttendance(refresh),
        watchChallenges(refresh),
        onApplicationsChanged(refresh),
        onPublication(refresh),
    ];
    return () => {
        for (const stop of stops) stop?.();
    };
}
