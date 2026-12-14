<script lang="ts">
    import { ArrowLeftIcon } from "@lucide/svelte";
    import WorkspaceActivities from "#lib/components/WorkspaceActivities.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.workspace.name} · Coordonator</title></svelte:head>
<main class="mx-auto max-w-lg px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-10">
    <a class="inline-flex items-center gap-2 py-2 font-semibold text-primary" href="/profile"
        ><ArrowLeftIcon class="size-5" /> Profil de voluntar</a
    >
    <p class="mt-6 text-sm font-medium text-muted-foreground">Coordonator</p>
    <h1 class="mb-8 text-3xl font-black">{data.workspace.name}</h1>
    <WorkspaceActivities activities={data.workspace.activities} title="Activități atribuite" />
</main>
