<script lang="ts">
    import { initials } from "#lib/format.ts";
    import type { Snippet } from "svelte";
    import { ChevronRightIcon, LogOutIcon } from "@lucide/svelte";
    import { logout, type Account } from "#lib/api/auth.ts";
    import { Button } from "./ui/button/index.ts";
    let { account, children }: { account: Account; children?: Snippet } = $props();
</script>

<header
    class="push-under fixed inset-x-0 top-0 z-30 h-(--header-h) pt-[env(safe-area-inset-top,0px)] flex items-center px-4 bg-background border-b"
>
    <h1 class="text-xl font-black">
        {account.accountType === "organisation" ? "Organizație" : "Profil"}
    </h1>
</header>
<main class="push-under mx-auto max-w-lg px-4 pt-(--header-h) pb-(--tabbar-h)">
    <section class="flex flex-col items-center gap-1 py-10 text-center">
        <span
            aria-hidden="true"
            class="mb-3 grid size-20 place-items-center rounded-full bg-primary/10 text-2xl font-bold text-primary"
        >
            {initials(account.name)}
        </span>
        <h2 class="max-w-full text-2xl font-black wrap-anywhere">{account.name}</h2>
        <p class="max-w-full wrap-anywhere text-muted-foreground">{account.email}</p>
    </section>
    {#if account.accountType === "volunteer" && account.coordinatorOrganizations.length}
        <section class="mb-8 grid gap-3">
            <h2 class="text-lg font-bold">Spații de coordonare</h2>
            {#each account.coordinatorOrganizations as org (org.id)}
                <a
                    class="flex items-center justify-between rounded-xl border p-4 font-semibold"
                    href="/coordinator/{org.id}"
                >
                    {org.name}<ChevronRightIcon class="size-5 text-muted-foreground" />
                </a>
            {/each}
        </section>
    {/if}
    {@render children?.()}
    <Button
        class="h-12 w-full"
        variant="outline"
        onclick={() => {
            logout();
            location.replace("/login");
        }}
    >
        <LogOutIcon /> Deconectează-te
    </Button>
</main>
