<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { acceptInvitation } from "#lib/api/invitations.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import * as Item from "#lib/components/ui/item/index.ts";
    import AccountPanel from "#lib/components/AccountPanel.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    let busy = $state(false);
    async function accept(id: string) {
        busy = true;
        try {
            await acceptInvitation(id);
            await refreshAll();
        } catch {
            toast.error("Nu am putut accepta invitația.");
        } finally {
            busy = false;
        }
    }
</script>

{#if data.account}
    <AccountPanel account={data.account}>
        {#if data.pending.length}
            <section class="mb-8 grid gap-3">
                <h2 class="text-lg font-bold">Invitații de coordonare</h2>
                {#each data.pending as { organisation }}
                    <Item.Root variant="outline" class="rounded-xl p-4">
                        <Item.Content
                            ><Item.Title class="text-base">{organisation.name}</Item.Title
                            ></Item.Content
                        >
                        <Button disabled={busy} onclick={() => accept(organisation.id)}
                            >Acceptă</Button
                        >
                    </Item.Root>
                {/each}
            </section>
        {/if}
    </AccountPanel>
{/if}
