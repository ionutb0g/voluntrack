<script lang="ts">
    import { toast } from "svelte-sonner";
    import * as Sidebar from "../ui/sidebar/index.ts";
    import * as Avatar from "../ui/avatar/index.ts";
    import {
        Building2Icon,
        CalendarDaysIcon,
        HeartHandshakeIcon,
        LogOutIcon,
        UsersIcon,
    } from "@lucide/svelte";
    import { logout, type Account } from "#lib/api/client.ts";
    import { initials } from "#lib/format.ts";
    import { page } from "$app/state";
    let { account, logoUrl }: { account: Account; logoUrl: string | null } = $props();
    const sidebar = Sidebar.useSidebar();
    const links = [
        { label: "Activități", href: "/org", icon: CalendarDaysIcon },
        { label: "Coordonatori", href: "/org/coordinators", icon: UsersIcon },
        { label: "Profil", href: "/org/profile", icon: Building2Icon },
    ];
    const active = $derived(
        page.url.pathname.startsWith("/org/activities/") ? "/org" : page.url.pathname,
    );
</script>

<Sidebar.Root>
    <Sidebar.Header class="px-5 pb-5 pt-[calc(1.25rem+env(safe-area-inset-top))]">
        <div class="flex items-center gap-2 font-heading text-lg font-black">
            <HeartHandshakeIcon class="size-7 text-primary" />Voluntrack
        </div>
    </Sidebar.Header>
    <Sidebar.Content>
        <Sidebar.Group>
            <Sidebar.Menu>
                {#each links as link}
                    <Sidebar.MenuItem>
                        <Sidebar.MenuButton
                            isActive={active === link.href}
                            class="h-11 px-3 text-sm data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
                        >
                            {#snippet child({ props })}
                                <a
                                    {...props}
                                    href={link.href}
                                    aria-current={active === link.href ? "page" : undefined}
                                    onclick={() => sidebar.setOpenMobile(false)}
                                >
                                    <link.icon />
                                    {link.label}
                                </a>
                            {/snippet}
                        </Sidebar.MenuButton>
                    </Sidebar.MenuItem>
                {/each}
            </Sidebar.Menu>
        </Sidebar.Group>
    </Sidebar.Content>
    <Sidebar.Footer class="border-t p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div class="flex items-center gap-3">
            <Avatar.Root>
                {#if logoUrl}<Avatar.Image src={logoUrl} alt="" class="object-cover" />{/if}
                <Avatar.Fallback class="bg-primary/10 font-semibold text-primary"
                    >{initials(account.name)}</Avatar.Fallback
                ></Avatar.Root
            >
            <div class="min-w-0">
                <p class="truncate text-sm font-bold">{account.name}</p>
                <p class="truncate text-xs text-muted-foreground">{account.email}</p>
            </div>
        </div>
        <Sidebar.MenuButton
            class="mt-1 h-10 text-sm"
            onclick={async () => {
                try {
                    await logout();
                    location.replace("/login");
                } catch {
                    toast.error("Deconectarea a eșuat. Încearcă din nou.");
                }
            }}><LogOutIcon /> Deconectează-te</Sidebar.MenuButton
        >
    </Sidebar.Footer>
</Sidebar.Root>
