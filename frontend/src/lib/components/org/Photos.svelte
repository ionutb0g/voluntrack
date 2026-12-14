<script lang="ts">
    import { XIcon } from "@lucide/svelte";
    import { Button } from "../ui/button/index.ts";
    let {
        files = [],
        urls = [],
        remove,
    }: { files?: File[]; urls?: string[]; remove?: (index: number) => void } = $props();
    let previews = $state<string[]>([]);
    $effect(() => {
        const sources = files.map((file) => URL.createObjectURL(file));
        previews = sources;
        return () => sources.forEach((url) => URL.revokeObjectURL(url));
    });
</script>

<div class="flex flex-wrap gap-3">
    {#each files.length ? previews : urls as src, i}
        <div class="relative">
            <img
                {src}
                alt={i === 0 ? "Copertă" : "Fotografia " + (i + 1)}
                class="h-20 w-28 rounded-lg object-cover"
            />
            {#if remove}
                <Button
                    aria-label={"Elimină fotografia " + (i + 1)}
                    variant="secondary"
                    size="icon-sm"
                    class="absolute top-1 right-1 rounded-full"
                    onclick={() => remove?.(i)}><XIcon /></Button
                >
            {/if}
        </div>
    {/each}
</div>
