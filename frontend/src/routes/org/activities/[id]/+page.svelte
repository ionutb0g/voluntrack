<script lang="ts">
    import { allocated } from "#lib/challenges.ts";
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import { goto } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { ArrowLeftIcon, PencilIcon, PlusIcon, Trash2Icon, MapPinIcon } from "@lucide/svelte";
    import {
        validateOpportunity,
        PublicationError,
        updateDraft,
        publishDraft,
        deleteDraft,
        publicationMessage,
        type Draft,
    } from "#lib/api/publishing.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import { startLabel } from "#lib/format.ts";
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import DraftSection, { type Section } from "#lib/components/org/DraftSection.svelte";
    import Cover from "#lib/components/org/Cover.svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import * as Card from "#lib/components/ui/card/index.ts";
    import * as Field from "#lib/components/ui/field/index.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    let draft = $derived(data.draft);
    const activity = $derived(draft ?? data.published);
    const used = $derived(allocated(data.published?.challenges ?? []));
    const names = $derived(
        draft
            ? data.people.filter((p) => draft?.coordinatorIds.includes(p.id))
            : (data.published?.coordinators ?? []),
    );
    const publishHint = $derived.by(() => {
        if (!draft) return "";
        try {
            validateOpportunity(
                draft,
                data.people.map((person) => person.id),
                draft.shifts.length ? clock.now : undefined,
            );
            return "";
        } catch (e) {
            if (e instanceof PublicationError) return e.message;
            throw e;
        }
    });
    let section = $state<Section>();
    let index = $state(-1);
    let error = $state("");
    let busy = $state(false);
    function edit(value: Section, i = -1) {
        index = i;
        section = value;
        error = "";
    }
    function saved(next: Draft) {
        draft = next;
        error = "";
    }
    async function remove(i: number) {
        if (!draft || busy) return;
        busy = true;
        try {
            saved(await updateDraft(draft, { shifts: draft.shifts.filter((_, j) => i !== j) }));
        } catch (e) {
            error = publicationMessage(e);
        } finally {
            busy = false;
        }
    }
    async function discard() {
        if (!draft || busy) return;
        busy = true;
        try {
            await deleteDraft(draft);
            await goto("/org?drafts=1", { replace: true, refreshAll: true });
            toast.success("Ciorna a fost ștearsă.");
        } catch (e) {
            error = publicationMessage(e);
            busy = false;
        }
    }
    async function publish() {
        if (!draft || busy || publishHint) return;
        busy = true;
        try {
            await publishDraft(draft.id, draft.revision);
        } catch (e) {
            error = publicationMessage(e);
            busy = false;
            return;
        }
        await goto("/org", { replace: true, refreshAll: true });
        toast.success("Activitatea a fost publicată.");
    }
</script>

<svelte:head><title>{activity?.title} · Voluntrack</title></svelte:head>
{#snippet action(key: Section, label: string, add = false)}
    {#if draft}
        <Button variant="outline" disabled={busy} class="h-9 text-xs" onclick={() => edit(key)}>
            {#if add}<PlusIcon />{:else}<PencilIcon />{/if}{label}
        </Button>
    {/if}
{/snippet}
{#if activity}
    <OrgHeader title="Activitate">
        {#if draft}
            <Button
                class="h-10 text-sm"
                disabled={busy || !!publishHint}
                aria-describedby={publishHint ? "publish-hint" : undefined}
                onclick={publish}>Publică</Button
            >
        {/if}
    </OrgHeader>
    <div class="mx-auto grid w-full max-w-4xl gap-5 p-4 md:p-8">
        <div class="flex items-center justify-between">
            <Button href="/org" variant="link" class="px-0 text-sm"
                ><ArrowLeftIcon /> Activități</Button
            >
            <Badge variant={draft ? "secondary" : "default"}>{draft ? "Ciornă" : "Publicată"}</Badge
            >
        </div>
        {#if publishHint}
            <Field.Description id="publish-hint" aria-live="polite" class="text-sm"
                >{publishHint}</Field.Description
            >
        {/if}
        {#if error}<Field.Error class="text-sm">{error}</Field.Error>{/if}
        <Card.Root class="bg-background">
            <Card.Header class="flex items-center justify-between">
                <h2 class="min-w-0 text-xl font-black wrap-anywhere">{activity.title}</h2>
                {@render action("details", "Detalii")}
            </Card.Header>
            <Card.Content class="grid gap-3 text-sm">
                <p class="whitespace-pre-line wrap-anywhere">
                    {activity.description || "Adaugă o descriere pentru voluntari."}
                </p>
                <p class="flex items-center gap-2 text-muted-foreground wrap-anywhere">
                    <MapPinIcon class="size-4 shrink-0" />{activity.locationName ||
                        "Loc de întâlnire nespecificat"}
                </p>
                <div class="grid gap-1 border-t pt-3">
                    <p class="font-semibold">
                        Provocări · {activity.challengeBudget} diamante per voluntar
                    </p>
                    <p class="text-muted-foreground">
                        {used} alocate · {activity.challengeBudget - used} disponibile
                    </p>
                </div>
            </Card.Content>
        </Card.Root>
        <Card.Root class="bg-background">
            <Card.Header class="flex items-center justify-between">
                <h2 class="text-base font-bold">Copertă</h2>
                {@render action(
                    "cover",
                    draft?.cover ? "Editează" : "Adaugă fotografia",
                    !draft?.cover,
                )}
            </Card.Header>
            <Card.Content>
                {#if draft?.cover || data.published?.imageUrl}
                    <Cover file={draft?.cover} url={data.published?.imageUrl} />
                {:else}<p class="text-sm text-muted-foreground">Fără fotografie de copertă</p>{/if}
            </Card.Content>
        </Card.Root>
        <Card.Root class="bg-background">
            <Card.Header class="flex items-center justify-between">
                <h2 class="text-base font-bold">Coordonatori</h2>
                {@render action("people", names.length ? "Editează" : "Alege")}
            </Card.Header>
            <Card.Content class="text-sm">
                {#each names as person}<p>{person.name}</p>{:else}<p class="text-muted-foreground">
                        Niciun coordonator selectat
                    </p>{/each}
            </Card.Content>
        </Card.Root>
        <Card.Root class="bg-background">
            <Card.Header class="flex items-center justify-between">
                <h2 class="text-base font-bold">Ture</h2>
                {@render action("shift", "Adaugă o tură", true)}
            </Card.Header>
            <Card.Content class="divide-y text-sm">
                {#each activity.shifts as shift, i}
                    <div class="flex items-center justify-between gap-2 py-3">
                        <div>
                            <p class="font-semibold">
                                {startLabel(shift.startsAt)} – {startLabel(shift.endsAt)}
                            </p>
                            <p class="text-muted-foreground">
                                {shift.capacity}
                                {shift.capacity === 1 ? "loc" : "locuri"}
                            </p>
                        </div>
                        {#if draft}
                            <div class="flex">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    disabled={busy}
                                    aria-label={"Editează tura " + (i + 1)}
                                    onclick={() => edit("shift", i)}><PencilIcon /></Button
                                >
                                <ConfirmAction
                                    title="Elimini tura?"
                                    description={startLabel(shift.startsAt) +
                                        " – " +
                                        startLabel(shift.endsAt) +
                                        ". Tura va fi eliminată din ciornă."}
                                    label="Elimină tura"
                                    onconfirm={() => remove(i)}
                                >
                                    {#snippet children(ask)}
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            disabled={busy}
                                            aria-label={"Elimină tura " + (i + 1)}
                                            onclick={ask}><Trash2Icon /></Button
                                        >
                                    {/snippet}
                                </ConfirmAction>
                            </div>
                        {/if}
                    </div>
                {:else}<p class="text-muted-foreground">Nu ai adăugat nicio tură.</p>{/each}
            </Card.Content>
        </Card.Root>
        {#if draft}
            <ConfirmAction
                title="Ștergi ciorna?"
                description={`„${draft.title}” și toate turele sale vor fi șterse definitiv.`}
                label="Șterge"
                onconfirm={discard}
            >
                {#snippet children(ask)}
                    <Button
                        class="justify-self-start text-destructive"
                        variant="ghost"
                        disabled={busy}
                        onclick={ask}><Trash2Icon /> Șterge ciorna</Button
                    >
                {/snippet}
            </ConfirmAction>
        {/if}
    </div>
{/if}
{#if draft && section}
    <DraftSection
        {draft}
        {section}
        {index}
        people={data.people}
        close={() => (section = undefined)}
        {saved}
    />
{/if}
