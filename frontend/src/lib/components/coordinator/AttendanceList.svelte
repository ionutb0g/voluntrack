<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import type { Attendance } from "#lib/types.ts";
    import { ThumbsUpIcon, ThumbsDownIcon } from "@lucide/svelte";
    import { earnedGems, feedbackGems } from "#lib/attendance.ts";
    import { recordAttendance, type AttendanceCommand } from "#lib/api/attendance.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import { clockLabel, startLabel } from "#lib/format.ts";
    import ConfirmAction from "../ConfirmAction.svelte";
    import EditorOverlay from "../org/EditorOverlay.svelte";
    import { Button } from "../ui/button/index.ts";
    import { Input } from "../ui/input/index.ts";
    import * as Field from "../ui/field/index.ts";
    import * as Empty from "../ui/empty/index.ts";
    import { Badge } from "../ui/badge/index.ts";

    const votes = ["positive", "negative"] as const;
    type Member = { id: string; name: string; attendance: Attendance | null };
    let {
        shift,
        members,
    }: { shift: { id: string; startsAt: string; endsAt: string }; members: Member[] } = $props();
    const start = $derived(Date.parse(shift.startsAt));
    const ended = $derived(clock.now >= Date.parse(shift.endsAt));
    let busy = $state(false);
    let open = $state(false);
    let selected = $state<Member>();
    let time = $state("");
    let useValidationTime = $state(false);
    let error = $state("");
    const minimum = $derived(
        Math.max(start, Date.parse(selected?.attendance?.requestedAt ?? shift.startsAt)),
    );
    function localTime(ms: number) {
        return new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    function edit(member: Member) {
        selected = member;
        error = "";
        const record = member.attendance!;
        useValidationTime = !record.clockedInAt && Date.parse(record.requestedAt) > start;
        time = localTime(
            record.clockedInAt
                ? Date.parse(record.clockedInAt)
                : Date.parse(record.requestedAt) <= start
                  ? start
                  : Date.now(),
        );
        open = true;
    }
    async function apply(member: Member, action: AttendanceCommand) {
        if (busy) return;
        busy = true;
        try {
            await recordAttendance(shift.id, action, member.id);
            open = false;
            await refreshAll();
            toast.success(action.kind === "feedback" ? "Feedback salvat." : "Pontaj actualizat.");
        } catch (e) {
            const message = e instanceof Error ? e.message : "Nu am putut salva pontajul.";
            if (open) error = message;
            else toast.error(message);
        } finally {
            busy = false;
        }
    }
    function save(event: SubmitEvent) {
        event.preventDefault();
        if (!selected || !time) return;
        // Preserve the actual request seconds when its minute is selected.
        const value = useValidationTime
            ? Date.now()
            : time === localTime(minimum)
              ? minimum
              : Date.parse(time);
        return apply(selected, {
            kind: selected.attendance?.clockedInAt ? "edit" : "validate",
            start: value,
        });
    }
</script>

<ul class="divide-y">
    {#each members as person (person.id)}
        {@const a = person.attendance}
        <li class="grid gap-3 py-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="font-semibold wrap-anywhere">{person.name}</h2>
                {#if a?.clockedInAt}
                    <Badge variant={a.clockedOutAt || ended ? "secondary" : "default"}
                        >{a.clockedOutAt || ended
                            ? "Finalizat"
                            : clock.now < start
                              ? "Validat"
                              : "În tură"}</Badge
                    >
                {:else if ended}<Badge variant="outline">Absent</Badge>
                {:else if a?.rejected}<Badge variant="destructive">Pontaj respins</Badge>
                {:else if a}<Badge>În validare</Badge>
                {:else}<Badge variant="outline">Nepontat</Badge>{/if}
            </div>
            {#if a?.clockedInAt}
                {@const until = a.clockedOutAt
                    ? Date.parse(a.clockedOutAt)
                    : Math.min(clock.now, Date.parse(shift.endsAt))}
                <p class="text-sm text-muted-foreground tabular-nums">
                    {startLabel(a.clockedInAt)} · {clockLabel(until - Date.parse(a.clockedInAt))}
                    {#if a.clockedOutAt}
                        · {earnedGems(a)} diamante{/if}
                </p>
                {#if a.feedback}
                    <div class="flex items-center gap-2 text-sm font-medium">
                        {#if a.feedback.vote === "positive"}<ThumbsUpIcon
                                class="size-4 text-primary"
                            /> Feedback pozitiv
                        {:else}<ThumbsDownIcon class="size-4 text-destructive" /> Feedback negativ{/if}
                        <span class="ml-auto"
                            >{a.feedback.gems > 0 ? "+" : ""}{a.feedback.gems} diamante</span
                        >
                    </div>
                {:else if a.clockedOutAt && earnedGems(a) > 0}
                    <div class="flex items-center gap-2">
                        <span class="mr-auto text-sm text-muted-foreground">Feedback opțional</span>
                        {#each votes as vote}
                            {@const amount = feedbackGems(a, vote)}
                            {@const text =
                                vote === "positive" ? "Feedback pozitiv" : "Feedback negativ"}
                            <ConfirmAction
                                title={text + "?"}
                                description={`${person.name} va avea ${earnedGems(a) + amount} diamante pentru această tură în loc de ${earnedGems(a)}. Decizia este definitivă pentru toți coordonatorii.`}
                                label="Confirmă feedbackul"
                                variant={amount > 0 ? "default" : "destructive"}
                                onconfirm={() => apply(person, { kind: "feedback", vote })}
                            >
                                {#snippet children(ask)}
                                    <Button
                                        class="h-11 px-3"
                                        variant="outline"
                                        aria-label={text}
                                        disabled={busy}
                                        onclick={ask}
                                    >
                                        {#if amount > 0}<ThumbsUpIcon
                                                class="size-4 text-primary"
                                            />+{amount}
                                        {:else}<ThumbsDownIcon
                                                class="size-4 text-destructive"
                                            />{amount}{/if}
                                    </Button>
                                {/snippet}
                            </ConfirmAction>
                        {/each}
                    </div>
                {/if}
            {:else if a && !a.rejected && !ended}
                <p class="text-sm text-muted-foreground">
                    Cerere trimisă · {startLabel(a.requestedAt)}
                </p>
            {/if}
            {#if !ended && a && !a.rejected && !a.clockedOutAt}
                <div class="flex flex-wrap gap-2">
                    {#if a.clockedInAt}
                        <Button
                            variant="outline"
                            class="h-11"
                            disabled={busy}
                            onclick={() => edit(person)}>Editează ora</Button
                        >
                        <ConfirmAction
                            title="Închei tura?"
                            description={`Pontajul pentru ${person.name} se va opri acum.`}
                            label="Încheie tura"
                            onconfirm={() => apply(person, { kind: "finish" })}
                        >
                            {#snippet children(ask)}
                                <Button
                                    variant="outline"
                                    class="h-11 text-destructive"
                                    disabled={busy}
                                    onclick={ask}>Clock out</Button
                                >
                            {/snippet}
                        </ConfirmAction>
                    {:else}
                        <Button class="h-11" disabled={busy} onclick={() => edit(person)}
                            >Validează</Button
                        >
                        <ConfirmAction
                            title="Respingi pontajul?"
                            description={`${person.name} va putea trimite o nouă cerere.`}
                            label="Respinge pontajul"
                            onconfirm={() => apply(person, { kind: "reject" })}
                        >
                            {#snippet children(ask)}
                                <Button
                                    variant="ghost"
                                    class="h-11 text-destructive"
                                    disabled={busy}
                                    onclick={ask}>Respinge</Button
                                >
                            {/snippet}
                        </ConfirmAction>
                    {/if}
                </div>
            {/if}
        </li>
    {:else}
        <li>
            <Empty.Root
                ><Empty.Description>Nu există voluntari confirmați.</Empty.Description></Empty.Root
            >
        </li>
    {/each}
</ul>
<EditorOverlay
    bind:open
    title={selected?.attendance?.clockedInAt ? "Editează pontajul" : "Validează pontajul"}
    description={`${selected?.name} · Cel mai devreme: ${startLabel(new Date(minimum).toISOString())}`}
>
    <form class="grid gap-5" onsubmit={save}>
        <Field.Field>
            <Field.Label for="attendance-start">Ora de început</Field.Label>
            <Input
                id="attendance-start"
                type="datetime-local"
                class="h-11 min-w-0 text-base"
                required
                min={localTime(minimum)}
                max={localTime(Math.max(clock.now, start))}
                oninput={() => (useValidationTime = false)}
                bind:value={time}
            />
            {#if useValidationTime}<Field.Description
                    >Se folosește ora validării dacă nu alegi altă oră.</Field.Description
                >{/if}
            {#if error}<Field.Error>{error}</Field.Error>{/if}
        </Field.Field>
        <Button type="submit" class="h-11 text-sm" disabled={busy || ended || !time}
            >Salvează</Button
        >
    </form>
</EditorOverlay>
