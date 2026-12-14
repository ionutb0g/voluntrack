<script lang="ts">
    import type { Snippet } from "svelte";
    import { IsMobile } from "#lib/hooks/is-mobile.svelte.ts";
    import * as Sheet from "../ui/sheet/index.ts";
    import * as Dialog from "../ui/dialog/index.ts";
    import * as Drawer from "../ui/drawer/index.ts";
    const mobile = new IsMobile();
    let {
        open = $bindable(false),
        title,
        description,
        desktop = "dialog",
        onOpenChangeComplete,
        children,
    }: {
        desktop?: "dialog" | "sheet";
        onOpenChangeComplete?: (open: boolean) => void;
        open: boolean;
        title: string;
        description: string;
        children: Snippet;
    } = $props();
</script>

{#if mobile.current}
    <Drawer.Root bind:open {onOpenChangeComplete} shouldScaleBackground={false}>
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
{:else if desktop === "sheet"}
    <Sheet.Root bind:open {onOpenChangeComplete}>
        <Sheet.Content side="right" class="overflow-y-auto data-[side=right]:sm:max-w-md">
            <Sheet.Header class="border-b p-6 pr-14">
                <Sheet.Title class="text-lg font-bold">{title}</Sheet.Title>
                <Sheet.Description class="text-sm">{description}</Sheet.Description>
            </Sheet.Header>
            <div class="p-6">{@render children()}</div>
        </Sheet.Content>
    </Sheet.Root>
{:else}
    <Dialog.Root bind:open {onOpenChangeComplete}>
        <Dialog.Content class="max-h-[90dvh] overflow-y-auto p-6 sm:max-w-md">
            <Dialog.Header>
                <Dialog.Title class="text-lg font-bold">{title}</Dialog.Title>
                <Dialog.Description>{description}</Dialog.Description>
            </Dialog.Header>
            {@render children()}
        </Dialog.Content>
    </Dialog.Root>
{/if}
