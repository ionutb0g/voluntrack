<script lang="ts">
    import { page } from "$app/state";
    import TabBar from "#lib/components/TabBar.svelte";
    import { ClipboardListIcon, UserIcon } from "@lucide/svelte";
    import type { LayoutProps } from "./$types";
    let { data, children }: LayoutProps = $props();
    const base = $derived("/coordinator/" + data.workspace.id);
</script>

{@render children()}
{#if page.url.pathname === base || page.url.pathname === base + "/profile"}
    <TabBar
        tabs={[
            { href: base, label: "Activități", icon: ClipboardListIcon },
            { href: base + "/profile", label: "Profil", icon: UserIcon },
        ]}
    />
{/if}
