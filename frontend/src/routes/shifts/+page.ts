import { getMyShifts } from "#lib/api/shifts.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async () => ({ myShifts: await getMyShifts() });
