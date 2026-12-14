<script lang="ts">
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import { shiftGems } from "#lib/gems.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import { clockInPhase, shiftProgress } from "#lib/clock-in.ts";
    import { clockLabel, durationLabel, intervalLabel, startLabel } from "#lib/format.ts";
    import { clockInWithToast, clockOutWithToast } from "#lib/navigation/clock-in-actions.ts";
    import type { ActivityDetail } from "#lib/types.ts";
    import { GemIcon, TimerOffIcon } from "@lucide/svelte";
    import TimerRing from "#lib/components/shifts/TimerRing.svelte";

    // Top of the "Activitate" tab for confirmed members: the shift that matters now
    // (the one in progress, else the next one). Same rules as the floating button:
    // inactive until 5 min before the start, then Clock in; on shift: timer + Clock out.
    let {
        activity,
        onchange,
    }: {
        activity: ActivityDetail;
        /** Refetches the activity (works both as a page and as a layer). */
        onchange: () => Promise<unknown> | void;
    } = $props();

    let busy = $state(false);
    const now = $derived(clock.now);

    const confirmed = $derived(
        activity.shifts.filter((s) => s.myApplication?.status === "confirmed"),
    );
    const shift = $derived(confirmed.find((s) => clockInPhase(s, now).phase !== "done"));
    const phase = $derived(shift ? clockInPhase(shift, now) : null);
    const progress = $derived(shift ? shiftProgress(shift, now) : null);
    const othersLeft = $derived(
        confirmed.filter((s) => s !== shift && clockInPhase(s, now).phase !== "done").length,
    );
    /** Estimated gems for time worked since the scheduled start. */
    const gemsSoFar = $derived.by(() => {
        if (phase?.phase !== "on-shift" || !shift) return 0;
        const start = Math.max(now - phase.msOnShift, Date.parse(shift.startsAt));
        return shiftGems(Math.min(now, Date.parse(shift.endsAt)) - start);
    });
    const endTime = $derived(
        shift ? intervalLabel(shift.startsAt, shift.endsAt).split("–")[1] : "",
    );

    async function act(kind: "in" | "out") {
        if (!shift) return;
        busy = true;
        if (kind === "in") await clockInWithToast(shift.id, activity.title, onchange);
        else await clockOutWithToast(shift.id, onchange);
        busy = false;
    }
</script>

{#if shift && phase}
    <section
        aria-label="Tura ta"
        class={[
            "flex flex-col gap-4 rounded-xl border bg-card p-4 transition-colors",
            (phase.phase === "open" || phase.phase === "on-shift") && "border-primary",
        ]}
    >
        <div class="flex items-center gap-3">
            <TimerRing
                {progress}
                iconClass={phase.phase === "later" || phase.phase === "countdown"
                    ? "text-muted-foreground"
                    : "text-primary"}
            />
            <div class="flex min-w-0 flex-col">
                <span class="text-xs font-semibold text-muted-foreground">
                    {phase.phase === "on-shift" ? "În tură" : "Următoarea ta tură"}
                </span>
                {#if phase.phase === "on-shift"}
                    <span class="text-xl font-bold tabular-nums">
                        {clockLabel(phase.msOnShift)}
                    </span>
                    <span class="text-sm text-muted-foreground tabular-nums">
                        {Math.floor(progress ?? 0)}% din tură · se termină la {endTime}
                    </span>
                {:else if phase.phase === "later" || phase.phase === "pending"}
                    <span class="text-xl font-bold">{startLabel(shift.startsAt)}</span>
                    <span class="text-sm text-muted-foreground tabular-nums">
                        {intervalLabel(shift.startsAt, shift.endsAt)} ·
                        {durationLabel(shift.startsAt, shift.endsAt)}
                    </span>
                {:else if phase.phase === "countdown" || phase.phase === "open"}
                    <span class="text-xl font-bold tabular-nums">
                        {phase.msUntilStart > 0
                            ? `Începe în ${clockLabel(phase.msUntilStart)}`
                            : "A început"}
                    </span>
                    <span class="text-sm text-muted-foreground tabular-nums">
                        {intervalLabel(shift.startsAt, shift.endsAt)} ·
                        {durationLabel(shift.startsAt, shift.endsAt)}
                    </span>
                {/if}
            </div>
        </div>

        {#if phase.phase === "on-shift"}
            <div class="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
                <span class="flex items-center gap-1.5 font-medium">
                    <GemIcon class="size-4" />+{gemsSoFar} până acum
                </span>
                <span class="text-muted-foreground">Pontaj validat</span>
            </div>
            <ConfirmAction
                required={now < Date.parse(shift.endsAt)}
                title="Închei tura mai devreme?"
                description="Pontajul se va opri acum. Nu vei putea relua această tură."
                label="Încheie tura"
                onconfirm={() => act("out")}
            >
                {#snippet children(ask)}
                    <Button
                        variant="destructive"
                        class="h-12 w-full text-base"
                        disabled={busy}
                        onclick={ask}
                    >
                        <TimerOffIcon data-icon="inline-start" />
                        Clock out
                    </Button>
                {/snippet}
            </ConfirmAction>
        {:else if phase.phase === "pending"}
            <p class="rounded-lg bg-muted p-3 text-center text-sm">
                Pontajul așteaptă validarea coordonatorului.
            </p>
        {:else}
            {#if shift.attendance?.rejected}<p class="text-sm text-destructive">
                    Pontaj respins. Poți încerca din nou.
                </p>{/if}
            <Button
                class="h-12 w-full text-base"
                disabled={busy || phase.phase !== "open"}
                onclick={() => act("in")}
            >
                Clock in
            </Button>
            {#if phase.phase !== "open"}
                <p class="-mt-2 text-center text-sm text-muted-foreground">
                    Poți face clock in cu 5 minute înainte de început.
                </p>
            {/if}
        {/if}

        {#if othersLeft}
            <p class="text-center text-xs text-muted-foreground">
                Mai ai {othersLeft}
                {othersLeft === 1 ? "tură confirmată" : "ture confirmate"} la această activitate.
            </p>
        {/if}
    </section>
{/if}
