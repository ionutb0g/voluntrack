<script lang="ts">
    import { PlusIcon } from "@lucide/svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import WorkspaceActivities from "#lib/components/WorkspaceActivities.svelte";
    import AccountPanel from "#lib/components/AccountPanel.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

{#if data.account}
    <AccountPanel account={data.account}>
        <Button href="/org/activities/new" class="mb-6 h-12 w-full text-base"
            ><PlusIcon /> Oportunitate nouă</Button
        >
        {#if data.workspace}
            <WorkspaceActivities
                activities={data.workspace.activities}
                title="Activitățile organizației"
            />
        {/if}
    </AccountPanel>
{/if}
