<script lang="ts">
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import { GemIcon } from "@lucide/svelte";
</script>

<!-- Placeholder until this tab is designed. -->
<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">Recompense</h1>
</header>

<main class="push-under px-4 pt-(--header-h) pb-(--tabbar-h)">
    <Empty.Root class="mt-16">
        <Empty.Header>
            <Empty.Media variant="icon"><GemIcon /></Empty.Media>
            <Empty.Title>În curând</Empty.Title>
            <Empty.Description>Ecranul acesta nu este gata încă.</Empty.Description>
        </Empty.Header>
    </Empty.Root>
</main>
