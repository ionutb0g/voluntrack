<script lang="ts">
    import AccountPanel from "#lib/components/AccountPanel.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

{#if data.account}
    <AccountPanel account={data.account} />
{/if}
