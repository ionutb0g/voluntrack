<script lang="ts">
    import TabBar from "#lib/components/TabBar.svelte";
    import { CalendarCheckIcon, ClipboardListIcon, UserIcon } from "@lucide/svelte";
    import type { LayoutProps } from "./$types";
    let { data, children }: LayoutProps = $props();
    const base = $derived("/coordinator/" + data.workspace.id);
</script>

{@render children()}
<TabBar
    tabs={[
        { href: base, label: "Activități", icon: ClipboardListIcon },
        { href: base + "/shifts", label: "Ture", icon: CalendarCheckIcon },
        { href: base + "/profile", label: "Profil", icon: UserIcon },
    ]}
/>
