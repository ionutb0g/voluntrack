<script lang="ts">
    import { Button } from "#lib/components/ui/button/index.ts";
    import * as Carousel from "#lib/components/ui/carousel/index.ts";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import * as Tabs from "#lib/components/ui/tabs/index.ts";
    import {
        ArrowLeftIcon,
        CalendarIcon,
        ClockIcon,
        GemIcon,
        MapPinIcon,
        MegaphoneIcon,
        TrophyIcon,
    } from "@lucide/svelte";
    import type { ActivityDetail, Shift } from "#lib/types.ts";
    import ActivityShiftCard from "./ActivityShiftCard.svelte";
    import CoordinatorPreview from "./CoordinatorPreview.svelte";
    import OrganisationPreview from "./OrganisationPreview.svelte";
    import ShiftRow from "./ShiftRow.svelte";

    // Used both as the /activities/[id] page and as a shallow-routed layer over Explore.
    let {
        activity,
        onchange,
        onback,
    }: {
        activity: ActivityDetail;
        /** Refetch the activity after the volunteer applies or withdraws. */
        onchange: () => Promise<unknown> | void;
        onback: () => void;
    } = $props();

    const dateFmt = new Intl.DateTimeFormat("ro", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    const dayFmt = new Intl.DateTimeFormat("ro", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
    const kmFmt = new Intl.NumberFormat("ro", { maximumFractionDigits: 1 });

    function groupByDay(shifts: Shift[]) {
        const groups = new Map<string, { date: Date; shifts: Shift[] }>();
        for (const s of shifts) {
            const date = new Date(s.startsAt);
            const key = date.toDateString();
            if (!groups.has(key)) groups.set(key, { date, shifts: [] });
            groups.get(key)!.shifts.push(s);
        }
        return [...groups.values()];
    }

    const days = $derived(groupByDay(activity.shifts));
    const range = $derived(
        activity.shifts.length
            ? dateFmt.formatRange(
                  new Date(activity.shifts[0].startsAt),
                  new Date(Math.max(...activity.shifts.map((s) => Date.parse(s.endsAt)))),
              )
            : null,
    );
    const maxGems = $derived(
        activity.shifts.reduce((sum, s) => sum + s.gems, 0),
    );

    // Confirmed on at least one shift → the activity becomes "yours": top tabs, and a
    // shift card with clock in/out at the top of the Activitate tab.
    const isMember = $derived(
        activity.shifts.some((s) => s.myApplication?.status === "confirmed"),
    );
    let tab = $state("activitate");
</script>

<!-- The activity details: the whole page for non-members, the Activitate tab for members. -->
{#snippet details()}
    {#if activity.imageUrls && activity.imageUrls.length > 1}
        <Carousel.Root aria-label="Fotografiile activității">
            <Carousel.Content>
                {#each activity.imageUrls as src, i}
                    <Carousel.Item>
                        <img class="w-full aspect-[2] object-cover" {src} alt={activity.title + " · " + (i + 1)} />
                    </Carousel.Item>
                {/each}
            </Carousel.Content>
            <Carousel.Previous class="start-3" aria-label="Fotografia anterioară" />
            <Carousel.Next class="end-3" aria-label="Fotografia următoare" />
        </Carousel.Root>
    {:else if activity.imageUrl}
        <img
            class="w-full aspect-[2] object-cover"
            src={activity.imageUrl}
            alt=""
        />
    {/if}

    <div class="px-4 pt-4 flex flex-col gap-8">
        <section class="flex flex-col gap-3">
            <OrganisationPreview organisation={activity.organisation} />

            <h1 class="text-2xl font-black leading-tight">{activity.title}</h1>

            <ul class="flex flex-col gap-1.5 text-sm">
                {#if range}
                    <li class="flex items-center gap-2">
                        <CalendarIcon class="size-4 shrink-0" />
                        {range}
                    </li>
                {/if}
                <li class="flex items-center gap-2">
                    <ClockIcon class="size-4 shrink-0" />
                    {activity.shifts.length}
                    {activity.shifts.length === 1 ? "tură" : "ture"}
                </li>
                <li class="flex items-center gap-2">
                    <MapPinIcon class="size-4 shrink-0" />
                    <span>
                        {activity.locationName}
                        {#if activity.distanceKm !== null}
                            <span class="text-muted-foreground">
                                · {kmFmt.format(activity.distanceKm)} km
                            </span>
                        {/if}
                    </span>
                </li>
                <li class="flex items-center gap-2">
                    <GemIcon class="size-4 shrink-0" />
                    1 diamant la 10 minute · până
                    la {maxGems} în total
                </li>
            </ul>
        </section>

        <section class="flex flex-col gap-2">
            <h2 class="text-lg font-bold">Despre activitate</h2>
            <p class="whitespace-pre-line text-muted-foreground">
                {activity.description}
            </p>
        </section>

        <section class="flex flex-col gap-4">
            <h2 class="text-lg font-bold">Ture</h2>
            {#if activity.isCoordinator}
                <div class="rounded-xl bg-muted p-4 text-sm">
                    <p>Coordonezi această activitate și nu te poți înscrie ca voluntar.</p>
                    <a class="mt-2 inline-block font-semibold text-primary" href="/coordinator/{activity.organisation.id}">Deschide spațiul de coordonare →</a>
                </div>
            {/if}
            {#each days as day (day.date.toDateString())}
                <div class="flex flex-col gap-2">
                    <h3
                        class="text-sm font-semibold text-muted-foreground first-letter:uppercase"
                    >
                        {dayFmt.format(day.date)}
                    </h3>
                    <!-- One rounded box per day; rows are separated by a border only. -->
                    <div
                        role="list"
                        class="flex flex-col overflow-hidden rounded-lg border"
                    >
                        {#each day.shifts as shift (shift.id)}
                            <ShiftRow readOnly={activity.isCoordinator} {shift} {onchange} />
                        {/each}
                    </div>
                </div>
            {/each}
        </section>

        <section class="flex flex-col gap-3">
            <h2 class="text-lg font-bold">Coordonatori</h2>
            <ul class="flex flex-col gap-1">
                {#each activity.coordinators as person (person.id)}
                    <li>
                        <CoordinatorPreview
                            {person}
                            organisationName={activity.organisation.name}
                        />
                    </li>
                {/each}
            </ul>
        </section>
    </div>
{/snippet}

<Tabs.Root bind:value={tab} class="contents">
<header
    class={[
        "fixed inset-x-0 top-0 z-30 flex flex-col bg-background border-b pt-[env(safe-area-inset-top,0px)]",
        isMember ? "h-[calc(var(--header-h)+var(--tabs-h))]" : "h-(--header-h)",
    ]}
>
    <div class="flex h-12 shrink-0 items-center gap-2 px-2">
        <Button variant="ghost" size="icon" onclick={onback} aria-label="Înapoi">
            <ArrowLeftIcon class="size-5" />
        </Button>
        <span class="truncate font-heading font-semibold">{activity.title}</span>
    </div>
    {#if isMember}
        <Tabs.List
            variant="line"
            class="h-(--tabs-h) w-full px-2 group-data-horizontal/tabs:h-(--tabs-h)"
        >
            <Tabs.Trigger value="activitate">Activitate</Tabs.Trigger>
            <Tabs.Trigger value="anunturi">
                Anunțuri
                {#if activity.unreadUpdates}
                    <span
                        class="grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
                    >
                        {activity.unreadUpdates}
                    </span>
                {/if}
            </Tabs.Trigger>
            <Tabs.Trigger value="provocari">Provocări</Tabs.Trigger>
        </Tabs.List>
    {/if}
</header>



<main
    class={[
        "pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]",
        isMember ? "pt-[calc(var(--header-h)+var(--tabs-h))]" : "pt-(--header-h)",
    ]}
>
    {#if isMember}
        <Tabs.Content value="activitate">
            <div class="px-4 pt-4 pb-6">
                <ActivityShiftCard {activity} {onchange} />
            </div>
            {@render details()}
        </Tabs.Content>
        <Tabs.Content value="anunturi">
            <Empty.Root class="mt-16 px-4">
                <Empty.Header>
                    <Empty.Media variant="icon"><MegaphoneIcon /></Empty.Media>
                    <Empty.Title>Anunțuri</Empty.Title>
                    <Empty.Description>
                        Aici vor apărea anunțurile organizației și ale coordonatorilor.
                    </Empty.Description>
                </Empty.Header>
            </Empty.Root>
        </Tabs.Content>
        <Tabs.Content value="provocari">
            <Empty.Root class="mt-16 px-4">
                <Empty.Header>
                    <Empty.Media variant="icon"><TrophyIcon /></Empty.Media>
                    <Empty.Title>Provocări</Empty.Title>
                    <Empty.Description>
                        Aici vor apărea provocările activității și diamantele pe care le poți
                        câștiga.
                    </Empty.Description>
                </Empty.Header>
            </Empty.Root>
        </Tabs.Content>
    {:else}
        {@render details()}
    {/if}
</main>
</Tabs.Root>
