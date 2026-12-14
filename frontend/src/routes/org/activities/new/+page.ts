import { getCoordinators } from "#lib/api/publishing.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { coordinators: await getCoordinators() };
};
