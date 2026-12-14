<script lang="ts">
    import ChallengeManager from "#lib/components/coordinator/ChallengeManager.svelte";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { openDetail, backToParent } from "#lib/navigation/coordinator.ts";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import { ArrowLeftIcon, ChevronRightIcon, MapPinIcon, MegaphoneIcon } from "@lucide/svelte";
    import * as Tabs from "#lib/components/ui/tabs/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { startLabel, durationLabel } from "#lib/format.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    const activity = $derived(data.activity);
    const requested = $derived(page.url.searchParams.get("tab"));
    const tab = $derived(
        requested === "shifts" || requested === "announcements" || requested === "challenges"
            ? requested
            : "details",
    );
    const schedule = $derived(data.schedule);
    const pending = $derived(
        schedule.reduce(
            (sum, s) => sum + (Date.parse(s.endsAt) > clock.now ? s.pendingCount : 0),
            0,
        ),
    );
</script>

<svelte:head><title>{activity.title} · Coordonator</title></svelte:head>
<Tabs.Root
    class="contents"
    value={tab}
    onValueChange={(value) =>
        goto(page.url.pathname + (value === "details" ? "" : "?tab=" + value), {
            shallow: true,
            replace: true,
            state: page.state,
        })}
>
    <header
        class="fixed inset-x-0 top-0 z-30 flex h-[calc(var(--header-h)+var(--tabs-h))] flex-col border-b bg-background pt-[env(safe-area-inset-top,0px)]"
    >
        <div class="flex h-12 shrink-0 items-center gap-2 px-2">
            <Button
                variant="ghost"
                size="icon"
                aria-label="Activități"
                href={data.base}
                onclick={backToParent}><ArrowLeftIcon class="size-5" /></Button
            >
            <h1 class="truncate font-heading font-semibold">{activity.title}</h1>
        </div>
        <Tabs.List
            variant="line"
            class="h-(--tabs-h) w-full px-2 group-data-horizontal/tabs:h-(--tabs-h)"
        >
            <Tabs.Trigger value="details">Detalii</Tabs.Trigger>
            <Tabs.Trigger value="announcements">Anunțuri</Tabs.Trigger>
            <Tabs.Trigger value="challenges">Provocări</Tabs.Trigger>
            <Tabs.Trigger value="shifts"
                >Ture {#if pending}<Badge aria-label={pending + " cereri în așteptare"}
                        >{pending}</Badge
                    >{/if}</Tabs.Trigger
            >
        </Tabs.List>
    </header>
    <main
        class="mx-auto max-w-lg px-4 pt-[calc(var(--header-h)+var(--tabs-h))] pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]"
    >
        <Tabs.Content value="challenges">
            <ChallengeManager
                activityId={activity.id}
                budget={activity.challengeBudget}
                challenges={data.challenges}
                eligible={data.eligible}
            />
        </Tabs.Content>
        <Tabs.Content value="announcements">
            <Empty.Root class="mt-16 px-4">
                <Empty.Header>
                    <Empty.Media variant="icon"><MegaphoneIcon /></Empty.Media>
                    <Empty.Title>Anunțuri</Empty.Title>
                    <Empty.Description
                        >Aici vor apărea anunțurile organizației și ale coordonatorilor.</Empty.Description
                    >
                </Empty.Header>
            </Empty.Root>
        </Tabs.Content>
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
                            onclick={openDetail}
                            href={page.url.pathname + "/shifts/" + shift.id}
                        >
                            <span class="grid min-w-0 flex-1 gap-1">
                                <time datetime={shift.startsAt} class="font-semibold"
                                    >{startLabel(shift.startsAt)}</time
                                >
                                <span class="text-sm text-muted-foreground"
                                    >{durationLabel(shift.startsAt, shift.endsAt)}</span
                                >
                                {#if Date.parse(shift.endsAt) <= clock.now}<Badge variant="outline"
                                        >Încheiată</Badge
                                    >{:else if Date.parse(shift.startsAt) <= clock.now}<Badge
                                        >În desfășurare</Badge
                                    >{/if}
                                {#if shift.pendingCount && Date.parse(shift.endsAt) > clock.now}<Badge
                                        variant="secondary"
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
    </main>
</Tabs.Root>
