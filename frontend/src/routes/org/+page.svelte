<script lang="ts">
    import { goto } from "$app/navigation";
    import { CalendarDaysIcon, ChevronRightIcon, FilePenLineIcon, PlusIcon } from "@lucide/svelte";
    import { createDraft, publicationMessage } from "#lib/api/publishing.ts";
    import { startLabel } from "#lib/format.ts";
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import EditorOverlay from "#lib/components/org/EditorOverlay.svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { Input } from "#lib/components/ui/input/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import * as Item from "#lib/components/ui/item/index.ts";
    import * as Field from "#lib/components/ui/field/index.ts";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    let open = $state(false);
    let title = $state("");
    let error = $state("");
    let busy = $state(false);
    const heading = $derived(data.drafts ? "Ciorne" : "Activități");
    async function create(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try {
            const id = await createDraft(title);
            open = false;
            await goto("/org/activities/" + id);
        } catch (e) {
            error = publicationMessage(e);
        } finally {
            busy = false;
        }
    }
</script>

<svelte:head><title>{heading} · Voluntrack</title></svelte:head>
<OrgHeader title={heading}>
    <Button
        class="h-10 text-sm"
        aria-label="Adaugă activitate"
        onclick={() => {
            title = "";
            error = "";
            open = true;
        }}
    >
        <PlusIcon /> Adaugă<span class="hidden sm:inline"> activitate</span>
    </Button>
</OrgHeader>
<div class="mx-auto w-full max-w-5xl px-4 py-6 md:p-8">
    {#if data.activities.length}
        <Item.Group class="gap-0 divide-y overflow-hidden rounded-xl border">
            {#each data.activities as a (a.id)}
                <article>
                    <Item.Root class="rounded-none py-4 hover:bg-muted/60 md:px-5">
                        {#snippet child({ props })}
                            <a {...props} href="/org/activities/{a.id}">
                                <Item.Media
                                    class="hidden size-11 rounded-lg bg-muted sm:flex"
                                    variant="icon"
                                >
                                    {#if a.draft}<FilePenLineIcon />{:else}<CalendarDaysIcon />{/if}
                                </Item.Media>
                                <Item.Content class="min-w-0">
                                    <Item.Title
                                        class="line-clamp-none text-sm font-semibold wrap-anywhere md:text-base"
                                        >{a.title}</Item.Title
                                    >
                                    <Item.Description
                                        >{a.count
                                            ? startLabel(new Date(a.start).toISOString()) +
                                              " · " +
                                              a.count +
                                              (a.count === 1 ? " tură" : " ture")
                                            : "Fără ture"}</Item.Description
                                    >
                                </Item.Content>
                                <Badge
                                    variant={a.draft ? "secondary" : "outline"}
                                    class={a.draft
                                        ? ""
                                        : "border-primary/20 bg-primary/5 text-primary"}
                                    >{a.draft ? "Ciornă" : "Publicată"}</Badge
                                >
                                <ChevronRightIcon class="size-4 text-muted-foreground" />
                            </a>
                        {/snippet}
                    </Item.Root>
                </article>
            {/each}
        </Item.Group>
    {:else}
        <Empty.Root class="mt-12">
            <Empty.Header>
                <Empty.Media variant="icon"><FilePenLineIcon /></Empty.Media>
                <Empty.Title>{data.drafts ? "Nu ai ciorne" : "Nu ai activități"}</Empty.Title>
                <Empty.Description>Adaugă o activitate pentru a începe.</Empty.Description>
            </Empty.Header>
        </Empty.Root>
    {/if}
</div>
<EditorOverlay
    bind:open
    title="Activitate nouă"
    description="Alege un titlu. Activitatea rămâne privată până la publicare."
>
    <form onsubmit={create}>
        <Field.Group>
            <Field.Field>
                <Field.Label for="title">Titlu</Field.Label>
                <Input
                    id="title"
                    required
                    bind:value={title}
                    class="h-11 px-3 text-base"
                    placeholder="Plantăm copaci în parc"
                />
            </Field.Field>
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <Button class="h-11 text-sm" type="submit" disabled={busy || !title.trim()}
                >Creează ciorna</Button
            >
        </Field.Group>
    </form>
</EditorOverlay>
