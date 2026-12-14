import { balances } from "#lib/api/attendance.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
    await parent();
    return { balances: await balances() };
};
