<script lang="ts">
    import { HeartHandshakeIcon, EyeIcon, EyeOffIcon, ArrowRightIcon } from "@lucide/svelte";
    import { AuthError, home, login, register } from "#lib/api/auth.ts";
    import { Button } from "./ui/button/index.ts";
    import * as Field from "./ui/field/index.ts";
    import * as InputGroup from "./ui/input-group/index.ts";
    import { Spinner } from "./ui/spinner/index.ts";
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
                    : "Nu am putut accesa contul. Verifică dacă browserul permite stocarea datelor și încearcă din nou.";
            busy = false;
        }
    }
</script>

<svelte:head><title>{title} · Voluntrack</title></svelte:head>

<main
    class="mx-auto flex max-w-md flex-col px-6 pt-[calc(3rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] md:min-h-dvh md:justify-center md:pt-[calc(2rem+env(safe-area-inset-top))]"
>
    <div class="mb-6 flex items-center gap-2 font-heading text-xl font-black md:mb-10">
        <span class="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"
            ><HeartHandshakeIcon /></span
        >
        Voluntrack
    </div>
    <h1 class="text-3xl font-black tracking-tight">{title}</h1>
    <p class="mt-2 mb-5 text-muted-foreground md:mb-7">
        {registering ? "Înscrie-te ca voluntar." : "Intră în contul tău Voluntrack."}
    </p>
    <form onsubmit={submit}>
        <Field.Group class="gap-5">
            {#if registering}
                <Field.Field>
                    <Field.Label for="name">Nume și prenume</Field.Label>
                    <Input id="name" autocomplete="name" bind:value={name} required class={field} />
                </Field.Field>
            {/if}
            <Field.Field>
                <Field.Label for="email">E-mail</Field.Label>
                <Input
                    id="email"
                    type="email"
                    autocomplete="username"
                    bind:value={email}
                    required
                    class={field}
                />
            </Field.Field>
            <Field.Field>
                <Field.Label for="password">Parolă</Field.Label>
                <InputGroup.Root class="h-12 rounded-xl bg-background">
                    <InputGroup.Input
                        id="password"
                        type={visible ? "text" : "password"}
                        autocomplete={registering ? "new-password" : "current-password"}
                        bind:value={password}
                        required
                        minlength={registering ? 8 : undefined}
                        aria-describedby={registering ? "password-hint" : undefined}
                        class="h-full px-3 text-base md:text-base"
                    />
                    <InputGroup.Addon align="inline-end">
                        <InputGroup.Button
                            size="icon-sm"
                            class="size-10"
                            aria-label={visible ? "Ascunde parola" : "Arată parola"}
                            onclick={() => (visible = !visible)}
                        >
                            {#if visible}<EyeOffIcon class="size-5" />{:else}<EyeIcon
                                    class="size-5"
                                />{/if}
                        </InputGroup.Button>
                    </InputGroup.Addon>
                </InputGroup.Root>
                {#if registering}
                    <Field.Description id="password-hint">Cel puțin 8 caractere.</Field.Description>
                {/if}
            </Field.Field>
            {#if registering}
                <Field.Field>
                    <Field.Label for="confirm">Confirmă parola</Field.Label>
                    <Input
                        id="confirm"
                        type={visible ? "text" : "password"}
                        autocomplete="new-password"
                        bind:value={confirmation}
                        required
                        class={field}
                    />
                </Field.Field>
            {/if}
            {#if error}<Field.Error class="text-sm">{error}</Field.Error>{/if}
            <Button type="submit" disabled={busy} class="mt-1 h-12 rounded-xl text-base">
                {registering ? "Creează contul" : "Intră în cont"}
                {#if busy}<Spinner />{:else}<ArrowRightIcon />{/if}
            </Button>
        </Field.Group>
    </form>
    <Field.Description class="last:mt-4 text-center text-sm">
        {registering ? "Ai deja cont?" : "Nu ai cont?"}
        <Button
            variant="link"
            class="px-1 text-sm font-bold"
            href={registering ? "/login" : "/register"}
        >
            {registering ? "Intră în cont" : "Înregistrează-te"}
        </Button>
    </Field.Description>
</main>
