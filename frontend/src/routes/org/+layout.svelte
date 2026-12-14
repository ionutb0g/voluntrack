<script lang="ts">
    import * as Sidebar from "#lib/components/ui/sidebar/index.ts";
    import OrganisationSidebar from "#lib/components/org/OrganisationSidebar.svelte";
    import type { LayoutProps } from "./$types";
    let { data, children }: LayoutProps = $props();
</script>

{#if data.account?.accountType === "organisation"}
    <Sidebar.Provider>
        <OrganisationSidebar account={data.account} logoUrl={data.organisation.logoUrl} />
        <Sidebar.Inset class="min-w-0 pb-[calc(2rem+env(safe-area-inset-bottom))]">
            {@render children()}
        </Sidebar.Inset>
    </Sidebar.Provider>
{/if}
