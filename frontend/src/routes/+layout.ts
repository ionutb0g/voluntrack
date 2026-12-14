import { redirect } from "@sveltejs/kit";
import { currentAccount, home } from "#lib/api/auth.ts";
import { getNextShift } from "#lib/api/shifts.ts";
import type { LayoutLoad } from "./$types";

export const ssr = false;
export const prerender = true;

export const load: LayoutLoad = async ({ url }) => {
    const account = currentAccount();
    const path = url.pathname;
    const publicPage = path === "/login" || path === "/register";
    if (!account) {
        if (!publicPage) redirect(307, "/login");
        return { account, nextShift: null };
    }
    const orgPage = path === "/org" || path.startsWith("/org/");
    if (publicPage || orgPage !== (account.accountType === "organisation")) {
        redirect(307, home(account));
    }
    return { account, nextShift: orgPage ? null : await getNextShift() };
};
