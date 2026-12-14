<script lang="ts">
    import type { PageProps } from "./$types";
    import * as Collapsible from "#lib/components/ui/collapsible/index.ts";
    import { startLabel } from "#lib/format.ts";
    let { data }: PageProps = $props();
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { ChevronDownIcon, GemIcon } from "@lucide/svelte";
</script>

<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">Recompense</h1>
</header>

<main class="push-under px-4 pt-(--header-h) pb-(--tabbar-h)">
    <section class="mx-auto max-w-lg py-6">
        <h2 class="mb-4 text-lg font-bold">Diamantele mele</h2>
        <div class="grid gap-3">
            {#each data.balances as balance (balance.id)}
                <Collapsible.Root class="rounded-xl border">
                    <Collapsible.Trigger
                        class="flex w-full items-center gap-2 p-4 text-left font-semibold"
                    >
                        <span class="mr-auto">{balance.name}</span>
                        <GemIcon class="size-5 text-primary" /><span
                            class="text-lg font-bold text-primary">{balance.gems}</span
                        >
                        <ChevronDownIcon class="size-4 text-muted-foreground" />
                    </Collapsible.Trigger>
                    <Collapsible.Content>
                        <ul class="px-4">
                            {#each balance.entries as entry}
                                <li class="grid gap-1 border-t py-4 text-sm">
                                    <h3 class="font-semibold wrap-anywhere">{entry.title}</h3>
                                    <time
                                        datetime={entry.at}
                                        class="mb-1 text-xs text-muted-foreground"
                                        >{startLabel(entry.at)}</time
                                    >
                                    {#if entry.kind === "challenge"}
                                        <p class="flex justify-between gap-2">
                                            <span class="wrap-anywhere"
                                                >Provocare · {entry.challenge}</span
                                            ><span class="font-medium text-primary"
                                                >+{entry.gems}</span
                                            >
                                        </p>
                                    {:else}
                                        <p class="flex justify-between">
                                            Prezență <span>+{entry.attendance}</span>
                                        </p>
                                        {#if entry.feedback}
                                            <p class="flex justify-between">
                                                {entry.feedback > 0
                                                    ? "Feedback pozitiv"
                                                    : "Feedback negativ"}<span
                                                    class={entry.feedback > 0
                                                        ? "text-primary"
                                                        : "text-destructive"}
                                                    >{entry.feedback > 0
                                                        ? "+"
                                                        : ""}{entry.feedback}</span
                                                >
                                            </p>
                                        {/if}
                                    {/if}
                                </li>
                            {/each}
                        </ul>
                    </Collapsible.Content>
                </Collapsible.Root>
            {/each}
        </div>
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
