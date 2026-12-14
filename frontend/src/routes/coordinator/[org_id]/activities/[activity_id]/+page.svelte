<script lang="ts">
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ArrowLeftIcon, ChevronRightIcon, MapPinIcon } from "@lucide/svelte";
    import * as Tabs from "#lib/components/ui/tabs/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { startLabel, durationLabel } from "#lib/format.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    const activity = $derived(data.activity);
    const tab = $derived(page.url.searchParams.get("tab") === "shifts" ? "shifts" : "details");
    const schedule = $derived(data.schedule.filter((s) => Date.parse(s.endsAt) > clock.now));
    const pending = $derived(schedule.reduce((sum, s) => sum + s.pendingCount, 0));
</script>

<svelte:head><title>{activity.title} · Coordonator</title></svelte:head>
<main class="mx-auto max-w-lg px-4 pt-[env(safe-area-inset-top)] pb-[calc(var(--tabbar-h)+1rem)]">
    <Button variant="link" href={data.base} class="h-12 px-0 text-sm"
        ><ArrowLeftIcon /> Activități</Button
    >
    <p class="text-sm text-muted-foreground">{data.workspace.name}</p>
    <h1 class="my-2 text-2xl font-black wrap-anywhere">{activity.title}</h1>
    <Tabs.Root
        value={tab}
        onValueChange={(value) =>
            goto(page.url.pathname + (value === "shifts" ? "?tab=shifts" : ""), {
                shallow: true,
                replace: true,
            })}
    >
        <Tabs.List
            variant="line"
            class="sticky top-[env(safe-area-inset-top)] z-10 grid w-full grid-cols-2 border-b bg-background group-data-horizontal/tabs:h-12"
        >
            <Tabs.Trigger value="details" class="text-sm">Detalii</Tabs.Trigger>
            <Tabs.Trigger value="shifts" class="text-sm"
                >Ture ({schedule.length}) {#if pending}<Badge
                        >{pending} {pending === 1 ? "cerere" : "cereri"}</Badge
                    >{/if}</Tabs.Trigger
            >
        </Tabs.List>
        <Tabs.Content value="details" class="grid gap-5 pt-3">
            {#if activity.imageUrl}<img
                    src={activity.imageUrl}
                    alt=""
                    class="aspect-2/1 w-full rounded-xl object-cover"
                />{/if}
            <div class="flex items-start gap-2 text-sm font-medium">
                <MapPinIcon class="size-5 shrink-0 text-primary" />{activity.locationName}
            </div>
            <section>
                <h2 class="mb-1 font-bold">Despre activitate</h2>
                <p class="text-sm leading-relaxed whitespace-pre-line wrap-anywhere">
                    {activity.description}
                </p>
            </section>
            <section>
                <h2 class="mb-1 font-bold">Coordonatori</h2>
                <p class="text-sm">{activity.coordinators.map((c) => c.name).join(", ")}</p>
            </section>
        </Tabs.Content>
        <Tabs.Content value="shifts">
            <ul class="divide-y">
                {#each schedule as shift (shift.id)}
                    <li>
                        <a
                            class="flex items-center gap-3 py-4 active:bg-muted"
                            href={page.url.pathname + "/shifts/" + shift.id}
                        >
                            <span class="grid min-w-0 flex-1 gap-1">
                                <time datetime={shift.startsAt} class="font-semibold"
                                    >{startLabel(shift.startsAt)}</time
                                >
                                <span class="text-sm text-muted-foreground"
                                    >{durationLabel(shift.startsAt, shift.endsAt)}</span
                                >
                                {#if Date.parse(shift.startsAt) <= clock.now}<Badge
                                        >În desfășurare</Badge
                                    >{/if}
                                {#if shift.pendingCount}<Badge variant="secondary"
                                        >{shift.pendingCount}
                                        {shift.pendingCount === 1 ? "cerere" : "cereri"}</Badge
                                    >{/if}
                            </span>
                            <span class="text-right text-sm tabular-nums"
                                >{shift.confirmedCount}/{shift.capacity}<span
                                    class="block text-xs text-muted-foreground">confirmați</span
                                ></span
                            >
                            <ChevronRightIcon class="size-4 text-muted-foreground" />
                        </a>
                    </li>
                {:else}
                    <li class="py-8 text-center text-sm text-muted-foreground">
                        Nu ai ture programate.
                    </li>
                {/each}
            </ul>
        </Tabs.Content>
    </Tabs.Root>
</main>
