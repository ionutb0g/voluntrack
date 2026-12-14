<script lang="ts">
    import { goto, refreshAll } from "$app/navigation";
    import ActivityScreen from "#lib/components/activity/ActivityScreen.svelte";
    import type { PageProps } from "./$types";

    // Direct visits / reloads of /activities/:id. From Explore, the same screen is
    // shown as a shallow route instead (see src/routes/+page.svelte).
    let { data }: PageProps = $props();

    function back() {
        if (history.length > 1) history.back();
        else goto("/");
    }
</script>

<ActivityScreen activity={data.activity} onchange={refreshAll} onback={back} />
