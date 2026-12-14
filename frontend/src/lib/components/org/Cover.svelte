<script lang="ts">
    let { file, url }: { file?: File | null; url?: string } = $props();
    let preview = $state("");
    $effect(() => {
        if (!file) return;
        const src = URL.createObjectURL(file);
        preview = src;
        return () => URL.revokeObjectURL(src);
    });
</script>

{#if file ? preview : url}
    <img
        src={file ? preview : url}
        alt="Copertă"
        class="aspect-2/1 w-full rounded-lg object-cover"
    />
{/if}
