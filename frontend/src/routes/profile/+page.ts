import { receivedInvitations } from "#lib/api/client.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { pending: await receivedInvitations() };
};
