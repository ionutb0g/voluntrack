<script lang="ts">
    import ShiftStatusBadge from "#lib/components/activity/ShiftStatusBadge.svelte";
    import ShiftDrawer from "#lib/components/shifts/ShiftDrawer.svelte";
    import { buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { durationLabel, startLabel } from "#lib/format.ts";
    import { CalendarXIcon } from "@lucide/svelte";
    import type { PageProps } from "./$types";

    let { data }: PageProps = $props();

    // One homogeneous, chronological list for now (next shift included).
    const shifts = $derived(
        [
            ...(data.myShifts.nextUp ? [data.myShifts.nextUp] : []),
            ...data.myShifts.upcoming,
        ].sort((a, b) => a.shift.startsAt.localeCompare(b.shift.startsAt)),
    );

    // Tapping a row opens the shift drawer. Keep the id, not the object, so the
    // drawer shows fresh data after refreshAll() (e.g. right after clock-in).
    let selectedId = $state<string | null>(null);
    let drawerOpen = $state(false);
    const selected = $derived(shifts.find((s) => s.shift.id === selectedId) ?? null);
</script>

<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">Turele mele</h1>
</header>

<main class="push-under pt-(--header-h) pb-(--tabbar-h)">
    {#if shifts.length}
        <!-- Full-width rows; each row handles its own padding. -->
        <ul>
            {#each shifts as item (item.shift.id)}
                <li class="border-b">
                    <button
                        type="button"
                        onclick={() => {
                            selectedId = item.shift.id;
                            drawerOpen = true;
                        }}
                        class="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors active:bg-muted"
                    >
                        {#if item.activity.imageUrl}
                            <img
                                src={item.activity.imageUrl}
                                alt=""
                                class="size-16 shrink-0 rounded-md object-cover"
                            />
                        {/if}
                        <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span class="truncate font-medium">{item.activity.title}</span>
                            <time
                                datetime={item.shift.startsAt}
                                class="truncate text-sm text-muted-foreground tabular-nums"
                            >
                                {startLabel(item.shift.startsAt)}
                            </time>
                            <span class="text-sm text-muted-foreground">
                                {durationLabel(item.shift.startsAt, item.shift.endsAt)}
                            </span>
                        </div>
                        <!-- Top-aligned with the title (the row itself centers its items). -->
                        <span class="shrink-0 self-start">
                            <ShiftStatusBadge application={item.shift.myApplication} iconOnly />
                        </span>
                    </button>
                </li>
            {/each}
        </ul>
    {:else}
        <Empty.Root class="mt-16 px-4">
            <Empty.Header>
                <Empty.Media variant="icon"><CalendarXIcon /></Empty.Media>
                <Empty.Title>Nu ai nicio tură</Empty.Title>
                <Empty.Description>
                    Aplică la o activitate și turele tale vor apărea aici.
                </Empty.Description>
            </Empty.Header>
            <Empty.Content>
                <a href="/" class={buttonVariants()}>Explorează activități</a>
            </Empty.Content>
        </Empty.Root>
    {/if}
</main>

<ShiftDrawer item={selected} bind:open={drawerOpen} />
