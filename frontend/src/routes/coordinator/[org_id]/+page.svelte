<script lang="ts">
    import WorkspaceActivities from "#lib/components/WorkspaceActivities.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.workspace.name} · Coordonator</title></svelte:head>
<header
    class="fixed inset-x-0 top-0 z-30 flex h-(--header-h) items-center justify-between gap-3 border-b bg-background px-4 pt-[env(safe-area-inset-top,0px)]"
>
    <h1 class="truncate text-xl font-black">{data.workspace.name}</h1>
    <span class="text-sm font-medium text-muted-foreground">Coordonator</span>
</header>
<main class="mx-auto max-w-lg px-4 pt-(--header-h) pb-(--tabbar-h)">
    <WorkspaceActivities
        activities={data.workspace.activities}
        title="Activități atribuite"
        orgId={data.workspace.id}
    />
</main>
