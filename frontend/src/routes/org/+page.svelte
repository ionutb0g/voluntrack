<script lang="ts">
    import WorkspaceActivities from "#lib/components/WorkspaceActivities.svelte";
    import AccountPanel from "#lib/components/AccountPanel.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

{#if data.account}
    <AccountPanel account={data.account}>
        {#if data.workspace}
            <WorkspaceActivities
                activities={data.workspace.activities}
                title="Activitățile organizației"
            />
        {/if}
    </AccountPanel>
{/if}
