<script lang="ts">
    import { initials } from "#lib/format.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import Badge from "#lib/components/ui/badge/badge.svelte";
    import * as Card from "#lib/components/ui/card/index.ts";
    import type { ActivityCard } from "#lib/types.ts";
    import {
        CalendarIcon,
        ClockIcon,
        GemIcon,
        MapPinIcon,
        ThumbsUpIcon,
    } from "@lucide/svelte";

    type Props = {
        activity: ActivityCard;
        /** Intercepts the card link (e.g. to open it as a shallow route). */
        onopen?: (e: MouseEvent & { currentTarget: HTMLAnchorElement }) => void;
    };

    let { activity, onopen }: Props = $props();

    const dateFormatter = new Intl.DateTimeFormat("ro", {
        year: "numeric",
        month: "short",
        day: "2-digit",
    });
    const kmFmt = new Intl.NumberFormat("ro", { maximumFractionDigits: 1 });
    const numFmt = new Intl.NumberFormat("ro");

    const interval = $derived<[Date, Date]>([
        new Date(activity.startsAt),
        new Date(activity.endsAt),
    ]);
</script>

<li>
    <!-- Stretched link: only the title is the <a>; its ::after covers the whole card. -->
    <Card.Root
        class="relative transition-transform has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 has-[a:active]:scale-[0.99]"
    >
        {#if activity.imageUrl}
            <img
                class="w-full aspect-[2] object-cover"
                src={activity.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
            />
        {/if}
        {#if activity.distanceKm !== null}
            <Badge class="absolute top-4 left-4 py-4">
                <MapPinIcon data-icon="inline-start" class="size-5!" />
                <span class="text-base font-bold">
                    {kmFmt.format(activity.distanceKm)} km
                </span>
            </Badge>
        {/if}
        <Card.Header>
            <div class="flex items-center gap-2 text-sm">
                <Avatar.Root class="size-6">
                    {#if activity.organisation.logoUrl}
                        <Avatar.Image
                            src={activity.organisation.logoUrl}
                            alt=""
                            class="grayscale"
                        />
                    {/if}
                    <Avatar.Fallback class="text-[0.6rem]">
                        {initials(activity.organisation.name)}
                    </Avatar.Fallback>
                </Avatar.Root>
                <span class="font-medium">{activity.organisation.name}</span>
                <span class="flex items-center gap-1 text-muted-foreground">
                    <ThumbsUpIcon size="14" />
                    <span class="text-xs">{numFmt.format(activity.likes)}</span>
                </span>
            </div>
            <Card.Title>
                <h2 class="text-lg font-bold">
                    <a
                        href="/activities/{activity.id}"
                        onclick={onopen}
                        class="outline-none after:absolute after:inset-0"
                    >
                        {activity.title}
                    </a>
                </h2>
            </Card.Title>
            <Card.Description class="line-clamp-2">
                {activity.description}
            </Card.Description>
        </Card.Header>
        <Card.Content>
            <div class="flex flex-col">
                <div class="flex items-center gap-2">
                    <CalendarIcon size="16" />
                    <span>
                        {#each dateFormatter.formatRangeToParts(...interval) as part}
                            {#if part.source == "startRange"}
                                <time datetime={activity.startsAt}>{part.value}</time>
                            {:else if part.source == "endRange"}
                                <time datetime={activity.endsAt}>{part.value}</time>
                            {:else}
                                <span>{part.value}</span>
                            {/if}
                        {/each}
                    </span>
                </div>
                <div class="flex items-center gap-2">
                    <ClockIcon size="16" />
                    <span>
                        {activity.shiftsCount}
                        {activity.shiftsCount === 1 ? "tură" : "ture"}
                    </span>
                </div>
                <div class="flex items-center gap-2">
                    <GemIcon size="16" />
                    <span>{activity.maxGems} diamante posibile</span>
                </div>
            </div>
        </Card.Content>
    </Card.Root>
</li>
