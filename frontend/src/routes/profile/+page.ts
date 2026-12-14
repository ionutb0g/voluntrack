import { pendingInvitations } from "#lib/api/invitations.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { pending: await pendingInvitations() };
};
