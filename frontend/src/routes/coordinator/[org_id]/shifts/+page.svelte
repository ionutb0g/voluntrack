<script lang="ts">
    import { page } from "$app/state";
    import { clock } from "#lib/clock.svelte.ts";
    import { startLabel, durationLabel } from "#lib/format.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { CalendarXIcon, ChevronRightIcon } from "@lucide/svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    const workspace = $derived(data.workspace);
    const filter = $derived(page.url.searchParams.get("activity"));
    const activity = $derived(workspace.activities.find((a) => a.id === filter));
    const shifts = $derived(
        workspace.schedule.filter(
            (s) => (!filter || s.activityId === filter) && Date.parse(s.endsAt) > clock.now,
        ),
    );
    let selectedId = $state("");
    let open = $state(false);
    const selected = $derived(workspace.schedule.find((s) => s.id === selectedId));
</script>

<svelte:head><title>Ture · {workspace.name}</title></svelte:head>
<header
    class="fixed inset-x-0 top-0 z-30 flex h-(--header-h) items-center justify-between gap-3 border-b bg-background px-4 pt-[env(safe-area-inset-top,0px)]"
>
    <h1 class="text-xl font-black">Ture</h1>
    <span class="truncate text-sm font-medium text-muted-foreground">{workspace.name}</span>
</header>
<main class="mx-auto max-w-lg pt-(--header-h) pb-(--tabbar-h)">
    {#if filter}
        <div class="flex items-center justify-between gap-2 border-b px-4 py-3">
            <h2 class="font-bold">{activity?.title ?? "Activitate indisponibilă"}</h2>
            <Button variant="outline" href={`/coordinator/${workspace.id}/shifts`}
                >Toate turele</Button
            >
        </div>
    {/if}
    <ul class="divide-y">
        {#each shifts as shift (shift.id)}
            <li>
                <button
                    class="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-muted"
                    onclick={() => {
                        selectedId = shift.id;
                        open = true;
                    }}
                >
                    <span class="grid min-w-0 flex-1 gap-1">
                        <span class="font-semibold"
                            >{filter ? startLabel(shift.startsAt) : shift.title}</span
                        >
                        <span class="text-sm text-muted-foreground"
                            >{filter
                                ? durationLabel(shift.startsAt, shift.endsAt)
                                : startLabel(shift.startsAt)}</span
                        >
                        {#if Date.parse(shift.startsAt) <= clock.now}<Badge>În desfășurare</Badge
                            >{/if}
                    </span>
                    <span class="text-right text-sm tabular-nums"
                        >{shift.confirmedCount}/{shift.capacity}<span
                            class="block text-xs text-muted-foreground">confirmați</span
                        ></span
                    >
                    <ChevronRightIcon class="size-4 text-muted-foreground" />
                </button>
            </li>
        {/each}
    </ul>
    {#if !shifts.length}
        <Empty.Root class="mt-10"
            ><Empty.Media variant="icon"><CalendarXIcon /></Empty.Media><Empty.Description
                >Nu ai ture programate.</Empty.Description
            ></Empty.Root
        >
    {/if}
</main>
<Drawer.Root bind:open shouldScaleBackground={false}>
    <Drawer.Content>
        {#if selected}
            <Drawer.Header>
                <Drawer.Title class="text-lg font-bold">{selected.title}</Drawer.Title>
                <Drawer.Description>{selected.locationName}</Drawer.Description>
            </Drawer.Header>
            <dl
                class="mx-auto grid w-full max-w-lg grid-cols-[auto_1fr] gap-3 px-5 pb-4 text-sm [&_dd]:text-right [&_dd]:font-medium [&_dt]:text-muted-foreground"
            >
                <dt>Început</dt>
                <dd>{startLabel(selected.startsAt)}</dd>
                <dt>Sfârșit</dt>
                <dd>{startLabel(selected.endsAt)}</dd>
                <dt>Voluntari confirmați</dt>
                <dd>{selected.confirmedCount} din {selected.capacity}</dd>
                <dt>Pe lista de așteptare</dt>
                <dd>{selected.waitlistCount}</dd>
            </dl>
        {/if}
        <Drawer.Footer class="pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <Drawer.Close class="h-11 font-medium">Închide</Drawer.Close>
        </Drawer.Footer>
    </Drawer.Content>
</Drawer.Root>
