<script lang="ts">
    import { clock } from "#lib/clock.svelte.ts";
    import { CLOCK_IN_OPENS_BEFORE_MS } from "#lib/clock-in.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import { startLabel } from "#lib/format.ts";
    import { ClipboardCheckIcon } from "@lucide/svelte";
    import { page } from "$app/state";
    import TabBar from "#lib/components/TabBar.svelte";
    import { ClipboardListIcon, UserIcon } from "@lucide/svelte";
    import type { LayoutProps } from "./$types";
    let { data, children }: LayoutProps = $props();
    const base = $derived("/coordinator/" + data.workspace.id);
    const current = $derived(
        data.workspace.schedule.filter(
            (s) =>
                Date.parse(s.startsAt) - CLOCK_IN_OPENS_BEFORE_MS <= clock.now &&
                clock.now < Date.parse(s.endsAt),
        ),
    );
    let open = $state(false);
    function link(s: (typeof current)[number]) {
        return base + "/activities/" + s.activityId + "/shifts/" + s.id + "?tab=attendance";
    }
</script>

{@render children()}
{#if page.url.pathname === base || page.url.pathname === base + "/profile"}
    {#if current.length}
        <div class="shortcut-space h-20" aria-hidden="true"></div>
        <div
            class="tab-shortcut pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+0.75rem)] z-30 flex justify-center"
        >
            {#if current.length === 1}
                <Button
                    class="pointer-events-auto h-14 rounded-full px-6 text-base shadow-lg"
                    href={link(current[0])}><ClipboardCheckIcon /> Prezență</Button
                >
            {:else}
                <Button
                    class="pointer-events-auto h-14 rounded-full px-6 text-base shadow-lg"
                    onclick={() => (open = true)}
                    ><ClipboardCheckIcon /> Prezență · {current.length} ture</Button
                >
            {/if}
        </div>
        <Drawer.Root bind:open shouldScaleBackground={false}>
            <Drawer.Content>
                <Drawer.Header
                    ><Drawer.Title>Ture active</Drawer.Title><Drawer.Description
                        >Alege tura pentru prezență.</Drawer.Description
                    ></Drawer.Header
                >
                <div class="overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                    {#each current as s}
                        <a
                            class="block border-t py-4 font-medium"
                            href={link(s)}
                            onclick={() => (open = false)}
                            >{s.title}<span class="block text-sm text-muted-foreground"
                                >{startLabel(s.startsAt)}</span
                            ></a
                        >
                    {/each}
                </div>
            </Drawer.Content>
        </Drawer.Root>
    {/if}
    <TabBar
        tabs={[
            { href: base, label: "Activități", icon: ClipboardListIcon },
            { href: base + "/profile", label: "Profil", icon: UserIcon },
        ]}
    />
{/if}
