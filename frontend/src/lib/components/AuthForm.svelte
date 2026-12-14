<script lang="ts">
    import { HeartHandshakeIcon, EyeIcon, EyeOffIcon, ArrowRightIcon } from "@lucide/svelte";
    import { AuthError, demoAccounts, home, login, register } from "#lib/api/auth.ts";
    import { Button } from "./ui/button/index.ts";
    import { Input } from "./ui/input/index.ts";

    let { registering = false }: { registering?: boolean } = $props();
    let name = $state("");
    let email = $state("");
    let password = $state("");
    let confirmation = $state("");
    let visible = $state(false);
    let busy = $state(false);
    let error = $state("");
    const title = $derived(registering ? "Creează un cont" : "Bine ai revenit!");
    const field = "h-12 rounded-xl bg-background px-3 text-base md:text-base";

    async function submit(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        if (registering && password !== confirmation) {
            error = "Parolele nu coincid.";
            return;
        }
        busy = true;
        error = "";
        try {
            const account = registering
                ? await register(name, email, password)
                : await login(email, password);
            // Start the in-memory volunteer data and navigation history for this account.
            location.replace(home(account));
        } catch (e) {
            error =
                e instanceof AuthError
                    ? e.message
                    : "Nu am putut accesa datele locale. Folosește HTTPS sau localhost și permite stocarea în browser.";
            busy = false;
        }
    }
</script>

<svelte:head><title>{title} · Voluntrack</title></svelte:head>

<main
    class="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]"
>
    <div class="mb-10 flex items-center gap-2 font-heading text-xl font-black">
        <span class="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"
            ><HeartHandshakeIcon /></span
        >
        Voluntrack
    </div>
    <h1 class="text-3xl font-black tracking-tight">{title}</h1>
    <p class="mt-2 mb-7 text-muted-foreground">
        {registering ? "Înscrie-te ca voluntar." : "Intră în contul tău Voluntrack."}
    </p>
    <form onsubmit={submit} class="grid gap-4 text-sm font-semibold">
        {#if registering}
            <div class="grid gap-2">
                <label for="name">Nume și prenume</label>
                <Input id="name" autocomplete="name" bind:value={name} required class={field} />
            </div>
        {/if}
        <div class="grid gap-2">
            <label for="email">E-mail</label>
            <Input
                id="email"
                type="email"
                autocomplete="username"
                bind:value={email}
                required
                class={field}
            />
        </div>
        <div class="grid gap-2">
            <label for="password">Parolă</label>
            <div class="relative">
                <Input
                    id="password"
                    type={visible ? "text" : "password"}
                    autocomplete={registering ? "new-password" : "current-password"}
                    bind:value={password}
                    required
                    minlength={registering ? 8 : undefined}
                    class={field + " pr-12"}
                />
                <button
                    type="button"
                    class="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted-foreground"
                    aria-label={visible ? "Ascunde parola" : "Arată parola"}
                    onclick={() => (visible = !visible)}
                >
                    {#if visible}<EyeOffIcon class="size-5" />{:else}<EyeIcon class="size-5" />{/if}
                </button>
            </div>
            {#if registering}<p class="font-normal text-muted-foreground">
                    Cel puțin 8 caractere.
                </p>{/if}
        </div>
        {#if registering}
            <div class="grid gap-2">
                <label for="confirm">Confirmă parola</label>
                <Input
                    id="confirm"
                    type={visible ? "text" : "password"}
                    autocomplete="new-password"
                    bind:value={confirmation}
                    required
                    class={field}
                />
            </div>
        {/if}
        {#if error}<p role="alert" class="text-destructive">{error}</p>{/if}
        <Button type="submit" disabled={busy} class="mt-2 h-12 rounded-xl text-base">
            {busy ? "Se încarcă…" : registering ? "Creează contul" : "Intră în cont"}
            <ArrowRightIcon />
        </Button>
    </form>
    <p class="mt-6 text-center text-sm">
        {registering ? "Ai deja cont?" : "Nu ai cont?"}
        <a class="font-bold text-primary" href={registering ? "/login" : "/register"}
            >{registering ? "Intră în cont" : "Înregistrează-te"}</a
        >
    </p>
    <aside class="mt-8 rounded-xl bg-muted p-4 text-sm">
        <p>Versiune demo. Folosește doar date fictive.</p>
        {#if !registering}
            <div class="mt-3 flex flex-wrap gap-2">
                {#each demoAccounts as account}
                    <Button
                        variant="outline"
                        disabled={busy}
                        onclick={() => {
                            email = account.email;
                            password = "voluntrack";
                            error = "";
                        }}
                    >
                        {account.accountType === "organisation"
                            ? "Organizație"
                            : account.coordinatorOrganizations.length
                              ? "Coordonator"
                              : "Voluntar"}
                    </Button>
                {/each}
            </div>
        {/if}
    </aside>
</main>
