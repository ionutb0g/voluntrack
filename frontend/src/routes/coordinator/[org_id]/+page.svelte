<script lang="ts">
    import { ArrowLeftIcon } from "@lucide/svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import WorkspaceActivities from "#lib/components/WorkspaceActivities.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.workspace.name} · Coordonator</title></svelte:head>
<main class="mx-auto max-w-lg px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
    <Button variant="link" class="px-0 text-base font-semibold" href="/profile">
        <ArrowLeftIcon class="size-5" /> Profil de voluntar
    </Button>
    <p class="mt-6 text-sm font-medium text-muted-foreground">Coordonator</p>
    <h1 class="mb-8 text-3xl font-black">{data.workspace.name}</h1>
    <WorkspaceActivities activities={data.workspace.activities} title="Activități atribuite" />
</main>
