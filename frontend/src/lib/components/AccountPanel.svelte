<script lang="ts">
    import { toast } from "svelte-sonner";
    import { initials } from "#lib/format.ts";
    import type { Snippet } from "svelte";
    import { ChevronRightIcon, LogOutIcon } from "@lucide/svelte";
    import { logout, type Account } from "#lib/api/client.ts";
    import * as Avatar from "./ui/avatar/index.ts";
    import * as Item from "./ui/item/index.ts";
    import { Button } from "./ui/button/index.ts";
    let {
        account,
        children,
        coordinator = false,
    }: { coordinator?: boolean; account: Account; children?: Snippet } = $props();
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
        <Avatar.Root aria-hidden="true" class="mb-3 size-20">
            <Avatar.Fallback class="bg-primary/10 text-2xl font-bold text-primary">
                {initials(account.name)}
            </Avatar.Fallback>
        </Avatar.Root>
        <h2 class="max-w-full text-2xl font-black wrap-anywhere">{account.name}</h2>
        <p class="max-w-full wrap-anywhere text-muted-foreground">{account.email}</p>
    </section>
    {#if !coordinator && account.accountType === "volunteer" && account.coordinatorOrganizations.length}
        <section class="mb-8 grid gap-3">
            <h2 class="text-lg font-bold">Spații de coordonare</h2>
            {#each account.coordinatorOrganizations as org (org.id)}
                <Item.Root variant="outline" class="rounded-xl p-4">
                    {#snippet child({ props })}
                        <a {...props} href="/coordinator/{org.id}">
                            <Item.Content
                                ><Item.Title class="text-base font-semibold">{org.name}</Item.Title
                                ></Item.Content
                            >
                            <Item.Actions
                                ><ChevronRightIcon
                                    class="size-5 text-muted-foreground"
                                /></Item.Actions
                            >
                        </a>
                    {/snippet}
                </Item.Root>
            {/each}
        </section>
    {/if}
    {@render children?.()}
    <Button
        class="h-12 w-full"
        variant="outline"
        onclick={async () => {
            try {
                await logout();
                location.replace("/login");
            } catch {
                toast.error("Deconectarea a eșuat. Încearcă din nou.");
            }
        }}
    >
        <LogOutIcon /> Deconectează-te
    </Button>
</main>
