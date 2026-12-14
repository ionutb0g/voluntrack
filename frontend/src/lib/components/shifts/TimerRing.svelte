<script lang="ts">
    import { Spinner } from "#lib/components/ui/spinner/index.ts";
    import { TimerIcon } from "@lucide/svelte";

    // Stopwatch inside a 44px circle, with an optional ring showing shift progress.
    // Used by the floating clock-in button and the activity's shift card.
    let {
        progress = null,
        inverted = false,
        busy = false,
        iconClass = "",
    }: {
        /** 0–100; null hides the ring (shift not started). */
        progress?: number | null;
        /** On a primary-colored background (light ring instead of primary). */
        inverted?: boolean;
        /** Show a spinner instead of the stopwatch. */
        busy?: boolean;
        iconClass?: string;
    } = $props();
</script>

<span class="relative grid size-11 shrink-0 place-items-center">
    {#if progress !== null}
        <!-- pathLength=100 → the dash length is the percent. -->
        <svg viewBox="0 0 44 44" class="absolute inset-0 -rotate-90" aria-hidden="true">
            <circle
                cx="22"
                cy="22"
                r="20"
                fill="none"
                stroke-width="3"
                class={inverted ? "stroke-primary-foreground/30" : "stroke-muted"}
            />
            <circle
                cx="22"
                cy="22"
                r="20"
                fill="none"
                stroke-width="3"
                stroke-linecap="round"
                pathLength="100"
                stroke-dasharray="100"
                stroke-dashoffset={100 - progress}
                class={[
                    "transition-[stroke-dashoffset] duration-1000 ease-linear",
                    inverted ? "stroke-primary-foreground" : "stroke-primary",
                ]}
            />
        </svg>
    {/if}
    {#if busy}
        <Spinner class="size-5" />
    {:else}
        <TimerIcon class={["size-5", iconClass]} />
    {/if}
</span>
