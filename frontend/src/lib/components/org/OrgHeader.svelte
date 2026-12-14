<script lang="ts">
    import type { Snippet } from "svelte";
    import * as Sidebar from "../ui/sidebar/index.ts";
    import { Separator } from "../ui/separator/index.ts";
    let { title, children }: { title: string; children?: Snippet } = $props();
</script>

<header class="sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)]">
    <div class="flex min-h-16 items-center gap-3 px-4 md:px-8">
        <Sidebar.Trigger aria-label="Meniu" class="size-9" />
        <Separator orientation="vertical" class="h-5 data-vertical:self-center" />
        <h1 class="min-w-0 flex-1 truncate text-lg font-black md:text-xl">{title}</h1>
        {@render children?.()}
    </div>
</header>
