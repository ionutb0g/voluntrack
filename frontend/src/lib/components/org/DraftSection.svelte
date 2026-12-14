<script lang="ts" module>
    const sections = {
        details: ["Detalii", "Completează informațiile pe care le vor vedea voluntarii."],
        photos: ["Fotografii", "Prima fotografie va fi coperta activității."],
        people: ["Coordonatori", "Alege cine gestionează cererile și prezența."],
        shift: ["Tură", "Stabilește intervalul și numărul de locuri disponibile."],
    };
    export type Section = keyof typeof sections;
</script>

<script lang="ts">
    import { untrack } from "svelte";
    import { ImagePlusIcon } from "@lucide/svelte";
    import {
        publicationMessage,
        updateDraft,
        type Draft,
        type Opportunity,
    } from "#lib/api/publishing.ts";
    import type { Person } from "#lib/types.ts";
    import { shiftGems } from "#lib/gems.ts";
    import { Button, buttonVariants } from "../ui/button/index.ts";
    import { Checkbox } from "../ui/checkbox/index.ts";
    import { Input } from "../ui/input/index.ts";
    import { Textarea } from "../ui/textarea/index.ts";
    import * as Field from "../ui/field/index.ts";
    import EditorOverlay from "./EditorOverlay.svelte";
    import Photos from "./Photos.svelte";
    let {
        section,
        draft,
        people,
        index,
        close,
        saved,
    }: {
        section: Section;
        draft: Draft;
        people: Person[];
        index: number;
        close: () => void;
        saved: (next: Draft) => void;
    } = $props();
    // Work on a snapshot so cancelling never mutates the saved record.
    const original = untrack(() => draft);
    const shift = untrack(() => original.shifts[index]);
    function localTime(iso?: string) {
        if (!iso) return "";
        const date = new Date(iso);
        return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
            .toISOString()
            .slice(0, 16);
    }
    let title = $state(original.title);
    let description = $state(original.description);
    let locationName = $state(original.locationName);
    let photos = $state.raw(original.photos);
    let ids = $state.raw(original.coordinatorIds);
    let start = $state(localTime(shift?.startsAt));
    let end = $state(localTime(shift?.endsAt));
    let capacity = $state(shift?.capacity?.toString() ?? "");
    const duration = $derived(Date.parse(end) - Date.parse(start));
    const label = $derived(
        section === "shift" ? (shift ? "Editează tura" : "Adaugă o tură") : sections[section][0],
    );
    const field = "h-11 bg-background px-3 text-base md:text-base";
    let busy = $state(false);
    let error = $state("");
    let open = $state(true);
    function changes(): Partial<Opportunity> {
        switch (section) {
            case "details":
                return {
                    title: title.trim(),
                    description: description.trim(),
                    locationName: locationName.trim(),
                };
            case "people":
                return { coordinatorIds: ids };
            case "photos":
                return { photos };
            case "shift": {
                const shifts = [...original.shifts];
                shifts.splice(shift ? index : shifts.length, shift ? 1 : 0, {
                    startsAt: new Date(start).toISOString(),
                    endsAt: new Date(end).toISOString(),
                    capacity: Number(capacity),
                });
                return { shifts };
            }
        }
    }
    async function submit(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try {
            saved(await updateDraft(original, changes()));
        } catch (e) {
            error = publicationMessage(e);
            busy = false;
        }
    }
</script>

<EditorOverlay
    bind:open={
        () => open,
        (v) => {
            open = v;
            if (!v) close();
        }
    }
    title={label}
    description={sections[section][1]}
>
    <form onsubmit={submit}>
        <Field.Group>
            {#if section === "details"}
                <Field.Field
                    ><Field.Label for="title">Titlu</Field.Label><Input
                        id="title"
                        required
                        bind:value={title}
                        class={field}
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="description">Descriere</Field.Label><Textarea
                        id="description"
                        bind:value={description}
                        class="min-h-28 text-base md:text-base"
                        placeholder="Ce vor face voluntarii?"
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="location">Loc de întâlnire</Field.Label><Input
                        id="location"
                        bind:value={locationName}
                        class={field}
                        placeholder="Adresa sau un punct de reper"
                    /></Field.Field
                >
            {:else if section === "photos"}
                <Photos
                    files={photos}
                    remove={(i) => (photos = photos.filter((_, j) => i !== j))}
                />
                <div>
                    <Input
                        id="photos"
                        type="file"
                        multiple
                        class="peer sr-only"
                        accept="image/jpeg,image/png,image/webp"
                        onchange={(e) => {
                            photos = [...photos, ...Array.from(e.currentTarget.files ?? [])];
                            e.currentTarget.value = "";
                        }}
                    />
                    <Field.Label
                        for="photos"
                        class={buttonVariants({
                            variant: "outline",
                            class: "w-full cursor-pointer h-11 peer-focus-visible:ring-2",
                        })}><ImagePlusIcon /> Alege fotografii</Field.Label
                    >
                </div>
            {:else if section === "people"}
                {#each people as person}
                    <Field.Field orientation="horizontal">
                        <Checkbox
                            id={"member-" + person.id}
                            checked={ids.includes(person.id)}
                            onCheckedChange={(v) =>
                                (ids = v
                                    ? [...ids, person.id]
                                    : ids.filter((id) => id !== person.id))}
                            class="size-5"
                        />
                        <Field.Label class="py-2 text-base" for={"member-" + person.id}
                            >{person.name}</Field.Label
                        >
                    </Field.Field>
                {:else}
                    <Field.Description
                        >Organizația nu are încă niciun coordonator.</Field.Description
                    >
                {/each}
            {:else}
                <Field.Field
                    ><Field.Label for="start">Început</Field.Label><Input
                        id="start"
                        type="datetime-local"
                        required
                        bind:value={start}
                        class={field}
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="end">Sfârșit</Field.Label><Input
                        id="end"
                        type="datetime-local"
                        required
                        bind:value={end}
                        class={field}
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="capacity">Locuri disponibile</Field.Label><Input
                        id="capacity"
                        type="number"
                        inputmode="numeric"
                        min="1"
                        step="1"
                        required
                        bind:value={capacity}
                        class={field}
                    /></Field.Field
                >
                {#if duration > 0}
                    {@const gems = shiftGems(duration)}
                    <Field.Description
                        >{gems}
                        {gems === 1 ? "diamant" : "diamante"} pentru tura completă</Field.Description
                    >
                {/if}
            {/if}
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <div class="flex justify-end gap-3">
                <Button variant="outline" class="h-11 text-sm" disabled={busy} onclick={close}
                    >Anulează</Button
                >
                <Button type="submit" class="h-11 text-sm" disabled={busy}>Salvează</Button>
            </div>
        </Field.Group>
    </form>
</EditorOverlay>
