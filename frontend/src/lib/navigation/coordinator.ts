import { goto } from "$app/navigation";
import { page } from "$app/state";

// Remember which links can pop the current history entry. Direct links and
// new tabs still have a real parent URL to return to.
export function openDetail(event: MouseEvent & { currentTarget: HTMLAnchorElement }) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
    event.preventDefault();
    return goto(event.currentTarget.href, {
        state: { coordinatorParent: page.url.pathname + page.url.search },
    });
}

export function backToParent(event: MouseEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
    if (
        page.state.coordinatorParent !==
        (event.currentTarget as HTMLAnchorElement).getAttribute("href")
    )
        return;
    event.preventDefault();
    history.back();
}
