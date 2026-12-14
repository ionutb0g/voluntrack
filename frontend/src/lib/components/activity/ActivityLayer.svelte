<script lang="ts">
    import { page } from "$app/state";
    import { layer, refreshActivity } from "#lib/navigation/activity-layer.svelte.ts";
    import type { ActivityDetail } from "#lib/types.ts";
    import { cubicOut } from "svelte/easing";
    import ActivityScreen from "./ActivityScreen.svelte";

    // Renders the activity opened with openActivity() on top of the current page.
    // The page underneath shifts left via the .push-under class (layout.css).
    const DURATION = 350;

    // iOS swipe-back already animates the pop itself; skip ours so it doesn't play twice.
    // Capture phase so this runs before SvelteKit's popstate handler updates page.state.
    $effect(() => {
        const onPopState = (e: PopStateEvent) => {
            layer.instant =
                (e as PopStateEvent & { hasUAVisualTransition?: boolean })
                    .hasUAVisualTransition ?? false;
        };
        addEventListener("popstate", onPopState, { capture: true });
        return () => removeEventListener("popstate", onPopState, { capture: true });
    });

    function pushLayer(_node: Element) {
        return {
            duration: layer.instant ? 0 : DURATION,
            easing: cubicOut,
            css: (t: number) => `transform: translateX(${(1 - t) * 100}%)`,
        };
    }
    function fadeScrim(_node: Element) {
        return {
            duration: layer.instant ? 0 : DURATION,
            easing: cubicOut,
            css: (t: number) => `opacity: ${t}`,
        };
    }

    // page.state.activity is already gone while the layer slides out; keep rendering
    // the last one until the outro ends.
    let lastActivity: ActivityDetail | undefined;
    const layerActivity = $derived.by(
        () => (lastActivity = page.state.activity ?? lastActivity),
    );

    // Lock the page behind the layer so iOS doesn't scroll it through the layer.
    $effect(() => {
        if (!page.state.activity) return;
        const root = document.documentElement;
        root.style.overflow = "hidden";
        return () => {
            root.style.overflow = "";
        };
    });
</script>

{#if page.state.activity && layerActivity}
    <div class="fixed inset-0 z-40 bg-black/30" transition:fadeScrim></div>
    <!-- The outer box animates; the inner one scrolls. Keeping them separate means the
         screen's fixed header stays put even while the layer is transformed. -->
    <div class="fixed inset-0 z-40 bg-background shadow-2xl" transition:pushLayer>
        <div class="absolute inset-0 overflow-y-auto overscroll-contain">
            <ActivityScreen
                activity={layerActivity}
                onchange={refreshActivity}
                onback={() => history.back()}
            />
        </div>
    </div>
{/if}
