import { balances } from "#lib/api/rewards.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { balances: await balances() };
};
