import { error } from "@sveltejs/kit";
import { getDraft, getCoordinators, getActivity } from "#lib/api/client.ts";
import type { PageLoad } from "./$types";
export const prerender = false;
export const load: PageLoad = async ({ parent, params }) => {
    const { account } = await parent();
    if (account?.accountType !== "organisation") error(403, "Acces interzis");
    const draft = await getDraft(params.id, account.organisationId);
    const published = draft ? null : await getActivity(params.id);
    if (!draft && published?.organisation.id !== account.organisationId)
        error(404, "Activitatea nu există");
    return { draft, published, people: await getCoordinators() };
};
