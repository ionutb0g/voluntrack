<script lang="ts">
    import { clock } from "#lib/clock.svelte.ts";
    import { clockInPhase, shiftProgress } from "#lib/clock-in.ts";
    import { clockLabel } from "#lib/format.ts";
    import { clockInWithToast } from "#lib/navigation/clock-in-actions.ts";
    import type { MyShift } from "#lib/types.ts";
    import ShiftDrawer from "./ShiftDrawer.svelte";
    import TimerRing from "./TimerRing.svelte";

    // Floating clock-in button above the tab bar, for the next confirmed shift.
    //   > 1 h before start: inactive · < 1 h: inactive + countdown
    //   ≤ 5 min before start → end: active, one tap clocks in · clocked in: time on shift
    // Once the shift has started, a ring around the stopwatch shows how much of it has passed.
    // When it isn't active, tapping opens the shift drawer instead.
    let { item }: { item: MyShift | null } = $props();

    let drawerOpen = $state(false);
    let busy = $state(false);

    const now = $derived(clock.now);
    const phase = $derived(item ? clockInPhase(item.shift, now) : null);
    const visible = $derived(!!phase && phase.phase !== "done");

    const progress = $derived(item ? shiftProgress(item.shift, now) : null);

    const active = $derived(phase?.phase === "open");

    async function tap() {
        if (!item || !phase) return;
        if (phase.phase === "open") {
            busy = true;
            await clockInWithToast(item.shift.id, item.activity.title);
            busy = false;
        } else {
            drawerOpen = true;
        }
    }
</script>

{#if visible && phase}
    <!-- Outer box takes .push-under's transform; the button itself stays centered. -->
    <div
        class="push-under tab-shortcut pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar-h)+0.75rem)] z-30 flex justify-center"
        style:view-transition-name="clock-in-fab"
    >
        <!-- h-14 pill: its rounded ends have a 28px radius. The 44px icon circle sits 6px
             in from the left edge, so it's concentric with the left end. -->
        <button
            type="button"
            onclick={tap}
            disabled={busy}
            class={[
                "pointer-events-auto flex h-14 items-center gap-3 rounded-full border py-0 pr-6 pl-1.5 shadow-lg transition-colors",
                active && "border-transparent bg-primary text-primary-foreground",
                (phase.phase === "on-shift" || phase.phase === "pending") &&
                    "border-primary bg-background",
                (phase.phase === "later" || phase.phase === "countdown") &&
                    "bg-muted text-muted-foreground",
            ]}
        >
            <TimerRing
                {progress}
                inverted={active}
                {busy}
                iconClass={phase.phase === "on-shift" ? "text-primary" : ""}
            />
            <span class="flex flex-col items-start leading-tight">
                <span class="font-semibold">
                    {phase.phase === "on-shift"
                        ? "În tură"
                        : phase.phase === "pending"
                          ? "În validare"
                          : item?.shift.attendance?.rejected
                            ? "Reîncearcă pontarea"
                            : "Clock in"}
                </span>
                {#if phase.phase === "countdown"}
                    <span class="text-xs tabular-nums">{clockLabel(phase.msUntilStart)}</span>
                {:else if phase.phase === "open" && phase.msUntilStart > 0}
                    <span class="text-xs tabular-nums opacity-80">
                        {clockLabel(phase.msUntilStart)}
                    </span>
                {:else if phase.phase === "on-shift"}
                    <span class="text-xs tabular-nums text-muted-foreground">
                        {clockLabel(phase.msOnShift)}
                    </span>
                {/if}
            </span>
        </button>
    </div>
{/if}

<!-- Outside the #if so clock-out (which hides the button) doesn't yank the drawer away. -->
<ShiftDrawer {item} bind:open={drawerOpen} />
