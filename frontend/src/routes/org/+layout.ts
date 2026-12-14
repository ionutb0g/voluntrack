import { ownProfile } from "#lib/api/organisation.ts";
import type { LayoutLoad } from "./$types";
export const load: LayoutLoad = async ({ parent }) => {
    await parent();
    return { organisation: ownProfile() };
};
