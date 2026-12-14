<script lang="ts">
    import type { Snippet } from "svelte";
    import { IsMobile } from "#lib/hooks/is-mobile.svelte.ts";
    import * as AlertDialog from "./ui/alert-dialog/index.ts";
    import * as Drawer from "./ui/drawer/index.ts";
    import { Button } from "./ui/button/index.ts";

    let {
        title,
        description,
        label,
        variant = "destructive",
        required = true,
        nested = false,
        onconfirm,
        children,
    }: {
        title: string;
        description: string;
        label: string;
        variant?: "default" | "destructive";
        required?: boolean;
        nested?: boolean;
        onconfirm: () => void;
        children: Snippet<[() => void]>;
    } = $props();

    const mobile = new IsMobile();
    const Root = $derived(nested ? Drawer.NestedRoot : Drawer.Root);
    let open = $state(false);
    function confirmAction() {
        if (!open) return;
        open = false;
        onconfirm();
    }
</script>

{@render children(() => (required ? (open = true) : onconfirm()))}
{#snippet actions()}
    <Button type="button" class="h-11 text-sm" variant="outline" onclick={() => (open = false)}
        >Anulează</Button
    >
    <Button type="button" class="h-11 text-sm" {variant} onclick={confirmAction}>{label}</Button>
{/snippet}
{#if mobile.current}
    <Root bind:open shouldScaleBackground={false}>
        <Drawer.Content>
            <Drawer.Header>
                <Drawer.Title>{title}</Drawer.Title>
                <Drawer.Description>{description}</Drawer.Description>
            </Drawer.Header>
            <Drawer.Footer class="flex-col-reverse pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {@render actions()}
            </Drawer.Footer>
        </Drawer.Content>
    </Root>
{:else}
    <AlertDialog.Root bind:open>
        <AlertDialog.Content>
            <AlertDialog.Header>
                <AlertDialog.Title>{title}</AlertDialog.Title>
                <AlertDialog.Description>{description}</AlertDialog.Description>
            </AlertDialog.Header>
            <AlertDialog.Footer>{@render actions()}</AlertDialog.Footer>
        </AlertDialog.Content>
    </AlertDialog.Root>
{/if}
