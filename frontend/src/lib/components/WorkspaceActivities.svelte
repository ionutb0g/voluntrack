<script lang="ts">
    import { startLabel } from "#lib/format.ts";
    import type { ActivityCard } from "#lib/types.ts";
    let { activities, title }: { activities: ActivityCard[]; title: string } = $props();
</script>

<section class="mb-8 grid gap-3">
    <h2 class="text-lg font-bold">{title}</h2>
    {#each activities as activity (activity.id)}
        <article class="rounded-xl border p-4">
            <h3 class="font-bold">{activity.title}</h3>
            <p class="mt-2 text-sm text-muted-foreground">
                {startLabel(activity.startsAt)} · {activity.shiftsCount}
                {activity.shiftsCount === 1 ? "tură" : "ture"}
            </p>
        </article>
    {:else}
        <p class="text-muted-foreground">Nu ai activități programate.</p>
    {/each}
</section>
