import { pendingInvitations } from "#lib/api/invitations.ts";
import { getCoordinators } from "#lib/api/publishing.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { people: await getCoordinators(), pending: await pendingInvitations() };
};
