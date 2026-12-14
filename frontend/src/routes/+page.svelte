<script lang="ts">
    import { openActivity } from "#lib/navigation/activity-layer.svelte.ts";
    import Post from "./Post.svelte";
    import type { PageProps } from "./$types";

    let { data }: PageProps = $props();
</script>

<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center justify-between px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">Oportunități</h1>
</header>

<main class="push-under px-4 pt-(--header-h) pb-(--tabbar-h)">
    <ul class="py-4 grid grid-cols-1 gap-8">
        {#each data.activities as activity (activity.id)}
            <Post {activity} onopen={openActivity} />
        {/each}
    </ul>
</main>
