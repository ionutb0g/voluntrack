import { sentInvitations, getCoordinators } from "#lib/api/client.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { people: await getCoordinators(), pending: await sentInvitations() };
};
