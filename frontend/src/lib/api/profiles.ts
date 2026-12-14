// Organisation / coordinator previews. Mocked; endpoints noted per function.
import type { CoordinatorProfile, OrganisationProfile } from "#lib/types.ts";
import {
    activities,
    coordinatorProfiles,
    organisationProfiles,
    organisations,
    people,
    shifts,
} from "./mock/db.ts";

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

/** GET /api/organisations/:id/ */
export async function getOrganisationProfile(
    id: string,
): Promise<OrganisationProfile | null> {
    await delay();
    const org = organisations[id];
    const extra = organisationProfiles[id];
    if (!org || !extra) return null;
    const upcomingActivities = Object.values(activities)
        .filter((a) => a.orgId === id)
        .map((a) => {
            const first = shifts
                .filter((s) => s.activityId === a.id)
                .sort((x, y) => x.startsAt.getTime() - y.startsAt.getTime())[0];
            return { id: a.id, title: a.title, startsAt: first?.startsAt.toISOString() ?? "" };
        })
        .sort((x, y) => x.startsAt.localeCompare(y.startsAt));
    return { ...org, ...extra, upcomingActivities };
}

/** GET /api/coordinators/:id/ */
export async function getCoordinatorProfile(
    id: string,
): Promise<CoordinatorProfile | null> {
    await delay();
    const person = people[id];
    const extra = coordinatorProfiles[id];
    if (!person || !extra) return null;
    return { ...person, ...extra };
}
