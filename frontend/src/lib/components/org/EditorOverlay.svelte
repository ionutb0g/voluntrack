<script lang="ts">
    import type { Snippet } from "svelte";
    import { IsMobile } from "#lib/hooks/is-mobile.svelte.ts";
    import * as Dialog from "../ui/dialog/index.ts";
    import * as Drawer from "../ui/drawer/index.ts";
    const mobile = new IsMobile();
    let {
        open = $bindable(false),
        title,
        description,
        children,
    }: { open: boolean; title: string; description: string; children: Snippet } = $props();
</script>

{#if mobile.current}
    <Drawer.Root bind:open shouldScaleBackground={false}>
        <Drawer.Content>
            <Drawer.Header>
                <Drawer.Title class="text-lg font-bold">{title}</Drawer.Title>
                <Drawer.Description>{description}</Drawer.Description>
            </Drawer.Header>
            <div class="overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {@render children()}
            </div>
        </Drawer.Content>
    </Drawer.Root>
{:else}
    <Dialog.Root bind:open>
        <Dialog.Content class="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md">
            <Dialog.Header>
                <Dialog.Title class="text-lg font-bold">{title}</Dialog.Title>
                <Dialog.Description>{description}</Dialog.Description>
            </Dialog.Header>
            {@render children()}
        </Dialog.Content>
    </Dialog.Root>
{/if}
