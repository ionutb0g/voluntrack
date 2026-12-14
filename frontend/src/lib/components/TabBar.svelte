<script lang="ts">
    import { page } from "$app/state";
    import {
        CalendarCheckIcon,
        CompassIcon,
        ShoppingBagIcon,
        UserIcon,
    } from "@lucide/svelte";

    const tabs = [
        { href: "/", label: "Explorează", icon: CompassIcon },
        { href: "/shifts", label: "Ture", icon: CalendarCheckIcon },
        { href: "/rewards", label: "Recompense", icon: ShoppingBagIcon },
        { href: "/profile", label: "Profil", icon: UserIcon },
    ];

    const isActive = (href: string) =>
        href === "/"
            ? page.url.pathname === "/"
            : page.url.pathname.startsWith(href);
</script>

<nav
    aria-label="Navigare principală"
    class="push-under fixed inset-x-0 bottom-0 z-30 h-(--tabbar-h) border-t bg-background pb-[env(safe-area-inset-bottom,0px)]"
    style:view-transition-name="tab-bar"
>
    <ul class="grid h-full grid-cols-4 pt-1">
        {#each tabs as tab (tab.href)}
            {@const active = isActive(tab.href)}
            <li>
                <a
                    href={tab.href}
                    aria-current={active ? "page" : undefined}
                    class={[
                        "group flex h-full items-center justify-center transition-colors",
                        active ? "text-primary" : "text-muted-foreground",
                    ]}
                >
                    <span
                        class={[
                            "flex flex-col items-center gap-1 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active:scale-90",
                            active ? "scale-112 -translate-y-0.5" : "scale-100",
                        ]}
                    >
                        <tab.icon
                            class="size-6"
                            strokeWidth={active ? 2.25 : 1.75}
                        />
                        <span class={["text-xs", active && "font-semibold"]}>
                            {tab.label}
                        </span>
                    </span>
                </a>
            </li>
        {/each}
    </ul>
</nav>
