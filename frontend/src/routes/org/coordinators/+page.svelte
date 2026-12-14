<script lang="ts">
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import { removeCoordinator, PublicationError } from "#lib/api/publishing.ts";
    import { UserMinusIcon, UserPlusIcon } from "@lucide/svelte";
    import { refreshAll } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { inviteCoordinator, revokeInvitation, InvitationError } from "#lib/api/invitations.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { Input } from "#lib/components/ui/input/index.ts";
    import EditorOverlay from "#lib/components/org/EditorOverlay.svelte";
    import * as Field from "#lib/components/ui/field/index.ts";
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import * as Item from "#lib/components/ui/item/index.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import { initials } from "#lib/format.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    let open = $state(false);
    let email = $state("");
    let busy = $state(false);
    let error = $state("");

    async function remove(id: string, pending: boolean) {
        if (busy) return;
        busy = true;
        try {
            if (pending) await revokeInvitation(id);
            else await removeCoordinator(id);
            toast.success(
                pending ? "Invitația a fost revocată." : "Coordonatorul a fost eliminat.",
            );
        } catch (e) {
            toast.error(
                e instanceof InvitationError || e instanceof PublicationError
                    ? e.message
                    : "Nu am putut salva modificările.",
            );
        } finally {
            busy = false;
            await refreshAll();
        }
    }

    async function invite(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try {
            await inviteCoordinator(email);
            open = false;
            toast.success("Invitația a fost trimisă.");
            await refreshAll();
        } catch (e) {
            error = e instanceof InvitationError ? e.message : "Nu am putut trimite invitația.";
        } finally {
            busy = false;
        }
    }
</script>

<OrgHeader title="Coordonatori">
    <Button
        class="h-10 text-sm"
        onclick={() => {
            email = "";
            error = "";
            open = true;
        }}
    >
        <UserPlusIcon /> Invită
    </Button>
</OrgHeader>
<Item.Group class="mx-auto w-full max-w-5xl divide-y p-4 md:p-8">
    {#each data.people as person}
        <Item.Root class="py-4">
            <Avatar.Root><Avatar.Fallback>{initials(person.name)}</Avatar.Fallback></Avatar.Root>
            <Item.Content class="min-w-0"
                ><Item.Title class="text-base wrap-anywhere">{person.name}</Item.Title
                ></Item.Content
            >
            <ConfirmAction
                title="Elimini coordonatorul?"
                description={`${person.name} va pierde accesul la spațiul de coordonare. Contul de voluntar rămâne activ.`}
                label="Elimină"
                onconfirm={() => remove(person.id, false)}
            >
                {#snippet children(ask)}
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={"Elimină " + person.name}
                        disabled={busy}
                        onclick={ask}><UserMinusIcon /></Button
                    >
                {/snippet}
            </ConfirmAction>
        </Item.Root>
    {:else}
        <Item.Description>Nu ai coordonatori.</Item.Description>
    {/each}
</Item.Group>

{#if data.pending.length}
    <section class="mx-auto w-full max-w-5xl px-4 md:px-8">
        <h2 class="font-bold">Invitații în așteptare</h2>
        <Item.Group class="divide-y">
            {#each data.pending as { volunteer }}
                <Item.Root class="py-4">
                    <Avatar.Root
                        ><Avatar.Fallback>{initials(volunteer.name)}</Avatar.Fallback></Avatar.Root
                    >
                    <Item.Content class="min-w-0">
                        <Item.Title class="text-base">{volunteer.name}</Item.Title>
                        <Item.Description class="wrap-anywhere">{volunteer.email}</Item.Description>
                    </Item.Content>
                    <ConfirmAction
                        title="Revoci invitația?"
                        description={`${volunteer.email} nu va mai putea accepta invitația.`}
                        label="Revocă invitația"
                        onconfirm={() => remove(volunteer.id, true)}
                    >
                        {#snippet children(ask)}
                            <Button variant="outline" disabled={busy} onclick={ask}>Revocă</Button>
                        {/snippet}
                    </ConfirmAction>
                </Item.Root>
            {/each}
        </Item.Group>
    </section>
{/if}
<EditorOverlay
    bind:open
    title="Invită un coordonator"
    description="Voluntarul poate accepta invitația din profilul său."
>
    <form onsubmit={invite}>
        <Field.Field>
            <Field.Label for="invite-email">E-mail</Field.Label>
            <Input
                id="invite-email"
                class="h-11 px-3 text-base"
                type="email"
                required
                autocomplete="off"
                placeholder="nume@exemplu.ro"
                bind:value={email}
                oninput={() => (error = "")}
            />
            {#if error}<Field.Error>{error}</Field.Error>{/if}
        </Field.Field>
        <Button class="mt-5 h-11 w-full text-sm" type="submit" disabled={busy || !email.trim()}
            >Trimite invitația</Button
        >
    </form>
</EditorOverlay>
