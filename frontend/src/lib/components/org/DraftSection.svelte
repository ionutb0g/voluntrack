<script lang="ts" module>
    const sections = {
        details: ["Detalii", "Completează informațiile pe care le vor vedea voluntarii."],
        cover: ["Fotografie de copertă", "Alege o fotografie JPG, PNG sau WebP pentru activitate."],
        people: ["Coordonatori", "Alege cine gestionează cererile și prezența."],
        shift: ["Tură", "Stabilește intervalul și numărul de locuri disponibile."],
    };
    export type Section = keyof typeof sections;
</script>

<script lang="ts">
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import { getLocalTimeZone, today, parseDate, type DateValue } from "@internationalized/date";
    import ShiftDate from "./ShiftDate.svelte";
    import { untrack } from "svelte";
    import { ImagePlusIcon } from "@lucide/svelte";
    import {
        publicationMessage,
        PublicationError,
        updateDraft,
        type Draft,
        type Opportunity,
    } from "#lib/api/publishing.ts";
    import type { Person } from "#lib/types.ts";
    import { Button, buttonVariants } from "../ui/button/index.ts";
    import { Checkbox } from "../ui/checkbox/index.ts";
    import { Input } from "../ui/input/index.ts";
    import { Textarea } from "../ui/textarea/index.ts";
    import * as Field from "../ui/field/index.ts";
    import EditorOverlay from "./EditorOverlay.svelte";
    import Cover from "./Cover.svelte";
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
    let challengeBudget = $state(original.challengeBudget);
    let title = $state(original.title);
    let description = $state(original.description);
    let locationName = $state(original.locationName);
    let cover = $state.raw(original.cover);
    let ids = $state.raw(original.coordinatorIds);
    const minValue = today(getLocalTimeZone());
    const existing = new Set(original.shifts.map((s) => localTime(s.startsAt).slice(0, 10)));
    const from = localTime(shift?.startsAt);
    const to = localTime(shift?.endsAt);
    let startDate = $state<DateValue | undefined>(from ? parseDate(from.slice(0, 10)) : undefined);
    let endDate = $state<DateValue | undefined>(to ? parseDate(to.slice(0, 10)) : undefined);
    let start = $state(from.slice(11));
    let end = $state(to.slice(11));
    let capacity = $state(shift?.capacity?.toString() ?? "");

    function chooseStart(day: DateValue) {
        const overnight = startDate && endDate?.compare(startDate.add({ days: 1 })) === 0;
        startDate = day;
        endDate = overnight ? day.add({ days: 1 }) : day;
    }

    const interval = $derived.by(() => {
        if (!startDate || !endDate || !start || !end) return null;
        const a = new Date(startDate.toString() + "T" + start);
        const b = new Date(endDate.toString() + "T" + end);
        return {
            startsAt: a.toISOString(),
            endsAt: b.toISOString(),
        };
    });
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
                    challengeBudget,
                    title: title.trim(),
                    description: description.trim(),
                    locationName: locationName.trim(),
                };
            case "people":
                return { coordinatorIds: ids };
            case "cover":
                return { cover };
            case "shift": {
                const shifts = [...original.shifts];
                if (!interval)
                    throw new PublicationError("Alege data și ora de început și de sfârșit.");
                shifts.splice(shift ? index : shifts.length, shift ? 1 : 0, {
                    startsAt: interval.startsAt,
                    endsAt: interval.endsAt,
                    capacity: Number(capacity),
                });
                shifts.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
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
            open = false;
        } catch (e) {
            error = publicationMessage(e);
            busy = false;
        }
    }
</script>

<EditorOverlay
    desktop="sheet"
    bind:open
    onOpenChangeComplete={(isOpen) => {
        if (!isOpen) close();
    }}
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
                <Field.Field>
                    <Field.Label for="budget">Buget de provocări per voluntar</Field.Label>
                    <Input
                        id="budget"
                        type="number"
                        inputmode="numeric"
                        min="0"
                        step="1"
                        required
                        class={field}
                        bind:value={challengeBudget}
                    />
                    <Field.Description
                        >Diamante disponibile pentru provocări. Lasă 0 pentru o activitate fără
                        provocări.</Field.Description
                    >
                </Field.Field>
            {:else if section === "cover"}
                <Cover file={cover} />
                <div>
                    <Input
                        id="cover"
                        type="file"
                        class="peer sr-only"
                        accept="image/jpeg,image/png,image/webp"
                        onchange={(e) => {
                            cover = e.currentTarget.files?.[0] ?? cover;
                            e.currentTarget.value = "";
                        }}
                    />
                    <Field.Label
                        for="cover"
                        class={buttonVariants({
                            variant: "outline",
                            class: "w-full cursor-pointer h-11 peer-focus-visible:ring-2",
                        })}
                    >
                        <ImagePlusIcon />
                        {cover ? "Schimbă fotografia" : "Alege o fotografie"}
                    </Field.Label>
                </div>
                {#if cover}
                    <ConfirmAction
                        nested
                        title="Elimini fotografia?"
                        description="Activitatea va rămâne fără copertă după salvare."
                        label="Elimină"
                        onconfirm={() => (cover = null)}
                    >
                        {#snippet children(ask)}
                            <Button variant="ghost" class="text-destructive" onclick={ask}
                                >Elimină fotografia</Button
                            >
                        {/snippet}
                    </ConfirmAction>
                {/if}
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
                <div class="grid gap-4">
                    <Field.Set class="min-w-0 gap-0">
                        <Field.Legend>Început</Field.Legend>
                        <div class="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
                            <ShiftDate
                                label="Data de început"
                                value={startDate}
                                {minValue}
                                {existing}
                                select={chooseStart}
                            />
                            <Input
                                aria-label="Ora de început"
                                type="time"
                                required
                                bind:value={start}
                                class="h-11 bg-background px-2 text-sm md:text-sm"
                            />
                        </div>
                    </Field.Set>
                    <Field.Set class="min-w-0 gap-0">
                        <Field.Legend>Sfârșit</Field.Legend>
                        <div class="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
                            <ShiftDate
                                label="Data de sfârșit"
                                value={endDate}
                                disabled={!startDate || startDate.compare(minValue) < 0}
                                maxValue={startDate?.add({ days: 1 })}
                                minValue={startDate && startDate.compare(minValue) > 0
                                    ? startDate
                                    : minValue}
                                {existing}
                                select={(day) => (endDate = day)}
                            />
                            <Input
                                aria-label="Ora de sfârșit"
                                type="time"
                                required
                                bind:value={end}
                                class="h-11 bg-background px-2 text-sm md:text-sm"
                            />
                        </div>
                    </Field.Set>
                </div>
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
            {/if}
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <div class="sticky bottom-0 flex justify-end gap-3 bg-popover py-2">
                <Button
                    variant="outline"
                    class="h-11 text-sm"
                    disabled={busy}
                    onclick={() => (open = false)}>Anulează</Button
                >
                <Button
                    type="submit"
                    class="h-11 text-sm"
                    disabled={busy || (section === "shift" && !interval)}
                >
                    Salvează
                </Button>
            </div>
        </Field.Group>
    </form>
</EditorOverlay>
