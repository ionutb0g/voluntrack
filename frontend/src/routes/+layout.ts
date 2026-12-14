import { getNextShift } from "#lib/api/shifts.ts";
import type { LayoutLoad } from "./$types";

export const ssr = false;
export const prerender = true;

// The next confirmed shift drives the floating clock-in button on every tab.
// refreshAll() (after apply / withdraw / clock-in) reruns this.
export const load: LayoutLoad = async () => ({ nextShift: await getNextShift() });
