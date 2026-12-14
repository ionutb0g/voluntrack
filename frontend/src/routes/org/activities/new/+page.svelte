<script lang="ts">
    import { goto } from "$app/navigation";
    import { ArrowLeftIcon, GemIcon, ImagePlusIcon, PlusIcon, Trash2Icon } from "@lucide/svelte";
    import { toast } from "svelte-sonner";
    import { PublicationError, publishOpportunity } from "#lib/api/publishing.ts";
    import { shiftGems } from "#lib/gems.ts";
    import { Button, buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Card from "#lib/components/ui/card/index.ts";
    import { Checkbox } from "#lib/components/ui/checkbox/index.ts";
    import * as Field from "#lib/components/ui/field/index.ts";
    import { Input } from "#lib/components/ui/input/index.ts";
    import { Textarea } from "#lib/components/ui/textarea/index.ts";
    import { Spinner } from "#lib/components/ui/spinner/index.ts";
    import type { PageProps } from "./$types";

    let { data }: PageProps = $props();
    let title = $state("");
    let description = $state("");
    let locationName = $state("");
    let selected = $state<Record<string, boolean>>({});
    let coverInput = $state<HTMLInputElement | null>(null);
    let cover = $state<File>();
    let preview = $state("");
    let error = $state("");
    let busy = $state(false);

    $effect(() => {
        if (!cover) return;
        const url = URL.createObjectURL(cover);
        preview = url;
        return () => URL.revokeObjectURL(url);
    });

    let nextId = 0;
    function emptyShift() {
        return { id: ++nextId, start: "", end: "", capacity: "" };
    }
    let shifts = $state([emptyShift()]);
    const field = "h-12 min-w-0 bg-background px-3 text-base md:text-base";
    function timestamp(value: string) {
        const date = new Date(value);
        return Number.isFinite(date.getTime()) ? date.toISOString() : "";
    }

    async function publish(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        error = "";
        try {
            await publishOpportunity({
                title,
                description,
                locationName,
                cover,
                coordinatorIds: data.coordinators
                    .filter((person) => selected[person.id])
                    .map((person) => person.id),
                shifts: shifts.map((s) => ({
                    startsAt: timestamp(s.start),
                    endsAt: timestamp(s.end),
                    capacity: Number(s.capacity),
                })),
            });
        } catch (e) {
            error =
                e instanceof PublicationError
                    ? e.message
                    : "Nu am putut salva oportunitatea. Verifică spațiul disponibil și încearcă din nou.";
            busy = false;
            return;
        }
        await goto("/org", { replace: true, refreshAll: true });
        toast.success("Oportunitatea a fost publicată.");
    }
</script>

<svelte:head><title>Oportunitate nouă · Voluntrack</title></svelte:head>
<main
    class="mx-auto max-w-lg px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]"
>
    <header class="mb-5 flex min-h-16 items-center gap-2">
        <Button href="/org" variant="ghost" size="icon" aria-label="Înapoi"
            ><ArrowLeftIcon class="size-5" /></Button
        >
        <h1 class="text-xl font-black">Oportunitate nouă</h1>
    </header>
    <form onsubmit={publish}>
        <Field.Group class="gap-7">
            <Field.Set>
                <Field.Legend class="sr-only">Detaliile activității</Field.Legend>
                <Field.Field>
                    <Field.Label for="title">Titlu</Field.Label>
                    <Input
                        id="title"
                        required
                        placeholder="Plantăm copaci în parc"
                        bind:value={title}
                        class={field}
                    />
                </Field.Field>
                <Field.Field>
                    <Field.Label for="description">Descriere</Field.Label>
                    <Textarea
                        id="description"
                        required
                        bind:value={description}
                        class="min-h-28 bg-background px-3 text-base md:text-base"
                        placeholder="Ce vor face voluntarii și ce trebuie să aducă?"
                    />
                </Field.Field>
                <Field.Field>
                    <Field.Label for="location">Loc de întâlnire</Field.Label>
                    <Input
                        id="location"
                        required
                        bind:value={locationName}
                        class={field}
                        placeholder="Adresa sau un punct de reper"
                    />
                </Field.Field>
                <Field.Field>
                    {#if cover && preview}
                        <img
                            src={preview}
                            alt="Previzualizarea copertei"
                            class="aspect-2/1 rounded-lg object-cover"
                        />
                    {/if}
                    <div class="flex items-center gap-2">
                        <Input
                            id="cover"
                            bind:ref={coverInput}
                            type="file"
                            class="peer sr-only"
                            accept="image/jpeg,image/png,image/webp"
                            onchange={(e) => {
                                const file = e.currentTarget.files?.[0];
                                if (file) cover = file;
                            }}
                        />
                        <Field.Label
                            for="cover"
                            class={buttonVariants({
                                variant: "outline",
                                class: "h-11 cursor-pointer peer-focus-visible:ring-2",
                            })}
                        >
                            <ImagePlusIcon />{cover ? "Schimbă fotografia" : "Adaugă o fotografie"}
                        </Field.Label>
                        {#if cover}
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Elimină fotografia"
                                onclick={() => {
                                    cover = undefined;
                                    if (coverInput) coverInput.value = "";
                                }}><Trash2Icon /></Button
                            >
                        {:else}
                            <span class="text-sm text-muted-foreground">Opțional</span>
                        {/if}
                    </div>
                </Field.Field>
            </Field.Set>
            <Field.Set class="gap-2">
                <Field.Legend class="font-bold data-[variant=legend]:text-lg"
                    >Coordonatori</Field.Legend
                >
                <Field.Description
                    >Alege cine va gestiona turele și cererile de înscriere.</Field.Description
                >
                {#each data.coordinators as person (person.id)}
                    <Field.Field orientation="horizontal">
                        <Checkbox
                            id={"member-" + person.id}
                            checked={selected[person.id] ?? false}
                            onCheckedChange={(checked) => (selected[person.id] = checked)}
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
            </Field.Set>
            <Field.Set>
                <Field.Legend class="font-bold data-[variant=legend]:text-lg">Ture</Field.Legend>
                {#each shifts as shift, i (shift.id)}
                    {@const duration = Date.parse(shift.end) - Date.parse(shift.start)}
                    <Card.Root class="gap-3 bg-background">
                        <Card.Header class="flex items-center justify-between">
                            <Card.Title class="text-base">Tura {i + 1}</Card.Title>
                            {#if shifts.length > 1}
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={"Elimină tura " + (i + 1)}
                                    onclick={() => shifts.splice(i, 1)}><Trash2Icon /></Button
                                >
                            {/if}
                        </Card.Header>
                        <Card.Content class="grid min-w-0 gap-4">
                            <Field.Field>
                                <Field.Label for={"start-" + shift.id}>Început</Field.Label>
                                <Input
                                    id={"start-" + shift.id}
                                    type="datetime-local"
                                    required
                                    bind:value={shift.start}
                                    class={field}
                                />
                            </Field.Field>
                            <Field.Field>
                                <Field.Label for={"end-" + shift.id}>Sfârșit</Field.Label>
                                <Input
                                    id={"end-" + shift.id}
                                    type="datetime-local"
                                    required
                                    bind:value={shift.end}
                                    class={field}
                                />
                            </Field.Field>
                            <Field.Field>
                                <Field.Label for={"capacity-" + shift.id}
                                    >Locuri disponibile</Field.Label
                                >
                                <Input
                                    id={"capacity-" + shift.id}
                                    type="number"
                                    inputmode="numeric"
                                    min="1"
                                    step="1"
                                    required
                                    bind:value={shift.capacity}
                                    class={field}
                                />
                            </Field.Field>
                            {#if duration > 0}
                                {@const gems = shiftGems(duration)}
                                <p class="flex items-center gap-2 text-sm text-primary">
                                    <GemIcon class="size-4" />{gems}
                                    {gems === 1 ? "diamant" : "diamante"} pentru tura completă
                                </p>
                            {/if}
                        </Card.Content>
                    </Card.Root>
                {/each}
                <Button
                    variant="outline"
                    class="h-11 text-sm"
                    onclick={() => shifts.push(emptyShift())}><PlusIcon /> Adaugă o tură</Button
                >
            </Field.Set>
            {#if error}<Field.Error class="text-sm">{error}</Field.Error>{/if}
            <Button
                class="h-12 text-base"
                type="submit"
                disabled={busy || !data.coordinators.length}
            >
                {#if busy}<Spinner />{/if}Publică oportunitatea
            </Button>
        </Field.Group>
    </form>
</main>
