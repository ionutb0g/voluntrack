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
    import { getLocalTimeZone, today, parseDate, type DateValue } from "@internationalized/date";
    import { Calendar, Day } from "../ui/calendar/index.ts";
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
    let title = $state(original.title);
    let description = $state(original.description);
    let locationName = $state(original.locationName);
    let cover = $state.raw(original.cover);
    let ids = $state.raw(original.coordinatorIds);
    const minValue = today(getLocalTimeZone());
    const existing = new Set(original.shifts.map((s) => localTime(s.startsAt).slice(0, 10)));
    const from = localTime(shift?.startsAt);
    const to = localTime(shift?.endsAt);
    let date = $state<DateValue | undefined>(from ? parseDate(from.slice(0, 10)) : undefined);
    let dates = $state<DateValue[]>([]);
    const selected = $derived(shift ? (date ? [date] : []) : dates);
    let start = $state(from.slice(11));
    let end = $state(to.slice(11));
    let capacity = $state(shift?.capacity?.toString() ?? "");
    const offset = shift
        ? (Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / 86400000
        : 0;
    let overnight = $state(offset > 0);
    let daysLater = $state(String(offset || 1));
    const extraDays = $derived(overnight ? Number(daysLater) : 0);
    const calendar = {
        minValue,
        locale: "ro-RO",
        weekStartsOn: 1,
        disableDaysOutsideMonth: true,
        class: "mx-auto w-fit p-0 [--cell-size:min(11vw,2.25rem)]",
    } as const;

    function interval(day: DateValue) {
        const first = day.toString();
        const last = day.add({ days: extraDays }).toString();
        return [new Date(first + "T" + start), new Date(last + "T" + end)] as const;
    }
    const estimates = $derived.by(() => {
        if (!start || !end || !Number.isSafeInteger(extraDays)) return [];
        return selected.map((day) => {
            const [a, b] = interval(day);
            return shiftGems(b.getTime() - a.getTime());
        });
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
                const added = selected.map((day) => {
                    const [a, b] = interval(day);
                    return {
                        startsAt: a.toISOString(),
                        endsAt: b.toISOString(),
                        capacity: Number(capacity),
                    };
                });
                shifts.splice(shift ? index : shifts.length, shift ? 1 : 0, ...added);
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
        } catch (e) {
            error = publicationMessage(e);
            busy = false;
        }
    }
</script>

<EditorOverlay
    editor
    bind:open={
        () => open,
        (v) => {
            open = v;
            if (!v) close();
        }
    }
    title={label}
    description={section === "shift" && !shift
        ? "Selectează una sau mai multe zile pentru același program."
        : sections[section][1]}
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
                    <Button variant="ghost" class="text-destructive" onclick={() => (cover = null)}
                        >Elimină fotografia</Button
                    >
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
                {#snippet cell({ day }: { day: DateValue })}
                    <Day
                        class={[
                            "[&[data-today]:not([data-selected])]:bg-muted! [&[data-today]:not([data-selected])]:text-foreground! data-selected:hover:text-primary-foreground!",
                            existing.has(day.toString())
                                ? "relative after:absolute after:bottom-0.5 after:size-1 after:rounded-full after:bg-current"
                                : "",
                        ]}
                    />
                {/snippet}
                {#if shift}
                    <Calendar {...calendar} type="single" bind:value={date} day={cell} />
                {:else}
                    <Calendar {...calendar} type="multiple" bind:value={dates} day={cell} />
                {/if}
                <Field.Description class="text-center" aria-live="polite">
                    {selected.length === 1 ? "O zi selectată" : selected.length + " zile selectate"}
                    {#if existing.size}
                        • Zile cu ture{/if}
                </Field.Description>
                <div class="grid grid-cols-2 gap-3">
                    <Field.Field>
                        <Field.Label for="start">Început</Field.Label>
                        <Input id="start" type="time" required bind:value={start} class={field} />
                    </Field.Field>
                    <Field.Field>
                        <Field.Label for="end">Sfârșit</Field.Label>
                        <Input id="end" type="time" required bind:value={end} class={field} />
                    </Field.Field>
                </div>
                <Field.Field orientation="horizontal">
                    <Checkbox id="overnight" bind:checked={overnight} />
                    <Field.Label for="overnight">Se termină în altă zi</Field.Label>
                </Field.Field>
                {#if overnight}
                    <Field.Field>
                        <Field.Label for="later">Zile până la încheiere</Field.Label>
                        <Input
                            id="later"
                            type="number"
                            min="1"
                            step="1"
                            required
                            bind:value={daysLater}
                            class={field}
                        />
                    </Field.Field>
                {/if}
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
                {#if estimates.length && Math.min(...estimates) > 0}
                    {@const gems = Math.min(...estimates)}
                    <Field.Description
                        >{gems}{#if gems !== Math.max(...estimates)}–{Math.max(...estimates)}{/if}
                        {gems === 1 ? "diamant" : "diamante"} pentru tura completă</Field.Description
                    >
                {/if}
            {/if}
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <div class="sticky bottom-0 flex justify-end gap-3 bg-popover py-2">
                <Button variant="outline" class="h-11 text-sm" disabled={busy} onclick={close}
                    >Anulează</Button
                >
                <Button
                    type="submit"
                    class="h-11 text-sm"
                    disabled={busy || (section === "shift" && !selected.length)}
                >
                    {section === "shift" && !shift && selected.length > 1
                        ? "Adaugă " + selected.length + " ture"
                        : "Salvează"}
                </Button>
            </div>
        </Field.Group>
    </form>
</EditorOverlay>
