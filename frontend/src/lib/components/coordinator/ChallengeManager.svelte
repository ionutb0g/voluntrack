<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { GemIcon, PencilIcon, PlusIcon, Trash2Icon } from "@lucide/svelte";
    import { allocated, type Challenge, type ChallengeChange } from "#lib/challenges.ts";
    import { manageChallenge } from "#lib/api/challenges.ts";
    import EditorOverlay from "../org/EditorOverlay.svelte";
    import ConfirmAction from "../ConfirmAction.svelte";
    import { Button } from "../ui/button/index.ts";
    import { Input } from "../ui/input/index.ts";
    import { Textarea } from "../ui/textarea/index.ts";
    import { Checkbox } from "../ui/checkbox/index.ts";
    import * as Field from "../ui/field/index.ts";
    import * as Card from "../ui/card/index.ts";
    let {
        activityId,
        budget,
        challenges,
        eligible,
    }: {
        activityId: string;
        budget: number;
        challenges: Challenge[];
        eligible: { id: string; name: string }[];
    } = $props();
    const used = $derived(allocated(challenges));
    let open = $state(false);
    let busy = $state(false);
    let error = $state("");
    let awarding = $state(false);
    let current = $state<Challenge>();
    let title = $state("");
    let description = $state("");
    let gems = $state<number>();
    let selected = $state<string[]>([]);
    const available = $derived(budget - used + (current?.gems ?? 0));
    const remaining = $derived(
        eligible.filter((p) => !current?.awards.some((a) => a.userId === p.id)),
    );
    function show(item?: Challenge, award = false) {
        current = item;
        awarding = award;
        selected = [];
        title = item?.title ?? "";
        description = item?.description ?? "";
        gems = item?.gems;
        error = "";
        open = true;
    }
    async function run(change: ChallengeChange) {
        if (busy) return;
        busy = true;
        try {
            await manageChallenge(activityId, change);
            open = false;
            await refreshAll();
            toast.success(
                change.kind === "award"
                    ? "Diamante acordate."
                    : change.kind === "delete"
                      ? "Provocare ștearsă."
                      : "Provocare salvată.",
            );
        } catch (e) {
            const message = e instanceof Error ? e.message : "Nu am putut salva provocarea.";
            if (open) error = message;
            else toast.error(message);
        } finally {
            busy = false;
        }
    }
    function submit(event: SubmitEvent) {
        event.preventDefault();
        if (awarding && current)
            return run({
                kind: "award",
                id: current.id,
                revision: current.revision,
                userIds: selected,
            });
        const input = { title, description, gems: Number(gems) };
        return run(
            current
                ? { kind: "edit", id: current.id, revision: current.revision, input }
                : { kind: "create", input },
        );
    }
</script>

<div class="grid gap-4 py-4">
    <div class="grid gap-1 rounded-xl bg-muted p-4">
        <p class="text-sm font-semibold">Buget per voluntar</p>
        <p class="flex items-center gap-2 text-xl font-bold">
            <GemIcon class="size-5 text-primary" />{budget - used} disponibile
        </p>
        <p class="text-sm text-muted-foreground">{used} din {budget} diamante alocate</p>
    </div>
    {#if budget}
        <Button class="h-11 text-sm" disabled={busy || used >= budget} onclick={() => show()}
            ><PlusIcon /> Adaugă provocare</Button
        >
    {:else}
        <p class="text-sm text-muted-foreground">
            Organizația nu a alocat diamante pentru provocări.
        </p>
    {/if}
    {#each challenges as item (item.id)}
        <Card.Root class="gap-3 bg-background">
            <Card.Header class="flex items-start justify-between gap-3">
                <h2 class="font-bold wrap-anywhere">{item.title}</h2>
                <span class="flex items-center gap-1 font-bold text-primary"
                    ><GemIcon class="size-4" />{item.gems}</span
                >
            </Card.Header>
            <Card.Content class="grid gap-2 text-sm">
                <p class="whitespace-pre-line wrap-anywhere">{item.description}</p>
                {#if item.awards.length}
                    <p class="text-muted-foreground">Finalizări: {item.awards.length}</p>
                    <p class="wrap-anywhere">
                        {eligible
                            .filter((p) => item.awards.some((a) => a.userId === p.id))
                            .map((p) => p.name)
                            .join(", ")}
                    </p>
                {/if}
            </Card.Content>
            <Card.Footer class="flex flex-wrap gap-2">
                <Button
                    class="h-11 flex-1"
                    variant="outline"
                    disabled={busy}
                    onclick={() => show(item, true)}>Acordă diamante</Button
                >
                {#if !item.awards.length}
                    <Button
                        class="size-11"
                        variant="ghost"
                        aria-label={"Editează " + item.title}
                        disabled={busy}
                        onclick={() => show(item)}><PencilIcon /></Button
                    >
                    <ConfirmAction
                        title="Ștergi provocarea?"
                        description={`„${item.title}” va fi eliminată, iar cele ${item.gems} diamante vor redeveni disponibile.`}
                        label="Șterge"
                        onconfirm={() =>
                            run({ kind: "delete", id: item.id, revision: item.revision })}
                    >
                        {#snippet children(ask)}
                            <Button
                                class="size-11 text-destructive"
                                variant="ghost"
                                aria-label={"Șterge " + item.title}
                                disabled={busy}
                                onclick={ask}><Trash2Icon /></Button
                            >
                        {/snippet}
                    </ConfirmAction>
                {/if}
            </Card.Footer>
        </Card.Root>
    {/each}
</div>

<EditorOverlay
    bind:open
    desktop="sheet"
    title={awarding ? "Confirmă finalizarea" : current ? "Editează provocarea" : "Provocare nouă"}
    description={awarding
        ? `${title} · Fiecare voluntar selectat primește ${gems} diamante. Acordarea este definitivă.`
        : `Ai la dispoziție ${available} diamante per voluntar.`}
>
    <form onsubmit={submit}>
        <Field.Group>
            {#if awarding}
                {#each remaining as person}
                    <Field.Field orientation="horizontal">
                        <Checkbox
                            id={"recipient-" + person.id}
                            class="size-5"
                            checked={selected.includes(person.id)}
                            onCheckedChange={(v) =>
                                (selected = v
                                    ? [...selected, person.id]
                                    : selected.filter((id) => id !== person.id))}
                        />
                        <Field.Label for={"recipient-" + person.id} class="py-2 text-base"
                            >{person.name}</Field.Label
                        >
                    </Field.Field>
                {:else}
                    <p class="text-sm text-muted-foreground">
                        {eligible.length
                            ? "Toți voluntarii eligibili au primit deja recompensa."
                            : "Nu există încă voluntari cu prezență validată."}
                    </p>
                {/each}
            {:else}
                <Field.Field
                    ><Field.Label for="challenge-title">Titlu</Field.Label><Input
                        id="challenge-title"
                        required
                        bind:value={title}
                        class="h-11 text-base"
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="challenge-description">Descriere</Field.Label><Textarea
                        id="challenge-description"
                        required
                        bind:value={description}
                        class="min-h-24 text-base"
                    /></Field.Field
                >
                <Field.Field
                    ><Field.Label for="challenge-gems">Diamante</Field.Label><Input
                        id="challenge-gems"
                        type="number"
                        inputmode="numeric"
                        min="1"
                        max={available}
                        required
                        bind:value={gems}
                        class="h-11 text-base"
                    /></Field.Field
                >
            {/if}
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <Button
                class="h-11 text-sm"
                type="submit"
                disabled={busy ||
                    (awarding
                        ? !selected.length
                        : !title.trim() ||
                          !description.trim() ||
                          !gems ||
                          gems > available ||
                          gems < 1 ||
                          !Number.isSafeInteger(gems))}
            >
                {awarding ? "Confirmă acordarea" : "Salvează"}
            </Button>
        </Field.Group>
    </form>
</EditorOverlay>
