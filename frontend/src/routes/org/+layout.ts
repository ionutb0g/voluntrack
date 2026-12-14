import { ownProfile } from "#lib/api/client.ts";
import type { LayoutLoad } from "./$types";
export const load: LayoutLoad = async ({ parent }) => {
    await parent();
    return { organisation: await ownProfile() };
};
