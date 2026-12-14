import { error } from "@sveltejs/kit";
import { getDraft, getCoordinators } from "#lib/api/publishing.ts";
import { getActivity } from "#lib/api/activities.ts";
import type { PageLoad } from "./$types";
export const prerender = false;
export const load: PageLoad = async ({ parent, params }) => {
    const { account } = await parent();
    const draft = await getDraft(params.id);
    const published = draft ? null : await getActivity(params.id);
    if (
        !draft &&
        (!published ||
            account?.accountType !== "organisation" ||
            published.organisation.id !== account.organisationId)
    )
        error(404, "Activitatea nu există");
    return { draft, published, people: await getCoordinators() };
};
