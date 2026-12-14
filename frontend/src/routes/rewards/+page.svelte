<script lang="ts">
    import type { PageProps } from "./$types";
    import * as Item from "#lib/components/ui/item/index.ts";
    let { data }: PageProps = $props();
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { GemIcon } from "@lucide/svelte";
</script>

<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">Recompense</h1>
</header>

<main class="push-under px-4 pt-(--header-h) pb-(--tabbar-h)">
    <section class="mx-auto max-w-lg py-6">
        <h2 class="mb-4 text-lg font-bold">Diamantele mele</h2>
        <Item.Group class="gap-3">
            {#each data.balances as balance}
                <Item.Root variant="outline" class="rounded-xl p-4">
                    <Item.Content
                        ><Item.Title class="text-base">{balance.name}</Item.Title></Item.Content
                    >
                    <Item.Actions class="text-lg font-bold text-primary"
                        ><GemIcon class="size-5" />{balance.gems}</Item.Actions
                    >
                </Item.Root>
            {/each}
        </Item.Group>
        {#if !data.balances.length}
            <Empty.Root class="mt-16">
                <Empty.Header>
                    <Empty.Media variant="icon"><GemIcon /></Empty.Media>
                    <Empty.Title>Nu ai încă diamante</Empty.Title>
                    <Empty.Description
                        >După fiecare tură validată, primești un diamant pentru fiecare 10 minute
                        începute.</Empty.Description
                    >
                </Empty.Header>
            </Empty.Root>
        {/if}
    </section>
</main>
