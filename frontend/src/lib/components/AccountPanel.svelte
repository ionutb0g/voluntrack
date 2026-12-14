<script lang="ts">
    import { LogOutIcon } from "@lucide/svelte";
    import { logout, type Account } from "#lib/api/auth.ts";
    import { Button } from "./ui/button/index.ts";
    let { account }: { account: Account } = $props();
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
            {account.name
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0])
                .join("")
                .toUpperCase()}
        </span>
        <h2 class="max-w-full text-2xl font-black wrap-anywhere">{account.name}</h2>
        <p class="max-w-full wrap-anywhere text-muted-foreground">{account.email}</p>
    </section>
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
