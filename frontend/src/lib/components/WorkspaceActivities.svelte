<script lang="ts">
    import { openDetail } from "#lib/navigation/coordinator.ts";
    import * as Item from "./ui/item/index.ts";
    import * as Empty from "./ui/empty/index.ts";
    import { startLabel } from "#lib/format.ts";
    import type { ActivityCard } from "#lib/types.ts";
    let { activities, title, orgId }: { orgId: string; activities: ActivityCard[]; title: string } =
        $props();
</script>

<section class="py-5 grid gap-3">
    <h2 class="text-lg font-bold">{title}</h2>
    {#each activities as activity (activity.id)}
        <article>
            <Item.Root variant="outline" class="rounded-xl p-4">
                {#snippet child({ props })}
                    <a
                        {...props}
                        onclick={openDetail}
                        href={`/coordinator/${orgId}/activities/${encodeURIComponent(activity.id)}`}
                    >
                        {#if activity.imageUrl}<img
                                class="size-16 shrink-0 rounded-md object-cover"
                                src={activity.imageUrl}
                                alt=""
                            />{/if}
                        <Item.Content>
                            <Item.Title class="text-base font-bold"
                                ><h3>{activity.title}</h3></Item.Title
                            >
                            <Item.Description class="text-sm">
                                {startLabel(activity.startsAt)} · {activity.shiftsCount}
                                {activity.shiftsCount === 1 ? "tură" : "ture"}
                            </Item.Description>
                        </Item.Content>
                    </a>
                {/snippet}
            </Item.Root>
        </article>
    {:else}
        <Empty.Root><Empty.Description>Nu ai activități programate.</Empty.Description></Empty.Root>
    {/each}
</section>
