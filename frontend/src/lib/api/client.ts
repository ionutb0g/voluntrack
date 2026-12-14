import type { Account } from "./auth.ts";
export type { Account };
export type { AttendanceCommand } from "./attendance.ts";
export type { Draft, Opportunity } from "./publishing.ts";
export { validateOpportunity, PublicationError } from "./opportunity.ts";
export function home(account: Account) {
    return account.accountType === "organisation" ? "/org" : "/";
}

const api =
    import.meta.env.VITE_API_MODE === "django"
        ? await import("./remote.ts")
        : await import("./browser.ts");

export const {
    AuthError,
    InvitationError,
    currentAccount,
    login,
    register,
    logout,
    getActivities,
    getActivity,
    getOrganisationProfile,
    getCoordinatorProfile,
    getMyShifts,
    getNextShift,
    applyToShift,
    withdrawFromShift,
    clockIn,
    clockOut,
    balances,
    getWorkspace,
    getApplicants,
    reviewApplication,
    recordAttendance,
    challengeBoard,
    manageChallenge,
    ownProfile,
    saveLogo,
    getCoordinators,
    removeCoordinator,
    sentInvitations,
    receivedInvitations,
    inviteCoordinator,
    revokeInvitation,
    acceptInvitation,
    listActivities,
    getDraft,
    createDraft,
    updateDraft,
    publishDraft,
    deleteDraft,
    publicationMessage,
    watchChanges,
} = api;
