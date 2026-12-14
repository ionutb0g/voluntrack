import { getActivities } from "#lib/api/activities.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async () => ({ activities: await getActivities() });
