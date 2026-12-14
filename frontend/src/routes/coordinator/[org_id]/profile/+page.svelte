<script lang="ts">
    import AccountPanel from "#lib/components/AccountPanel.svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { ArrowLeftIcon } from "@lucide/svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

<svelte:head><title>Profil · {data.workspace.name}</title></svelte:head>
{#if data.account}
    <AccountPanel account={data.account} coordinator>
        <p class="mb-5 text-center font-semibold">Coordonator · {data.workspace.name}</p>
        <Button class="mb-3 h-12 w-full" href="/profile"
            ><ArrowLeftIcon /> Profil de voluntar</Button
        >
    </AccountPanel>
{/if}
