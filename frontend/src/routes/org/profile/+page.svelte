<script lang="ts">
    import { refreshAll } from "$app/navigation";
    import { toast } from "svelte-sonner";
    import { CameraIcon } from "@lucide/svelte";
    import { saveLogo } from "#lib/api/organisation.ts";
    import { initials } from "#lib/format.ts";
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import EditorOverlay from "#lib/components/org/EditorOverlay.svelte";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import * as Card from "#lib/components/ui/card/index.ts";
    import * as Field from "#lib/components/ui/field/index.ts";
    import { Input } from "#lib/components/ui/input/index.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    const org = $derived(data.organisation);
    let open = $state(false);
    let busy = $state(false);
    let file = $state<File>();
    let preview = $state("");
    let error = $state("");
    $effect(() => {
        if (!open || !file) return;
        const url = URL.createObjectURL(file);
        preview = url;
        return () => URL.revokeObjectURL(url);
    });

    async function save(event: SubmitEvent) {
        event.preventDefault();
        if (!file || busy) return;
        busy = true;
        try {
            await saveLogo(file);
            await refreshAll();
            open = false;
            toast.success("Fotografia a fost actualizată.");
        } catch {
            error = "Nu am putut salva fotografia. Încearcă o altă imagine.";
        } finally {
            busy = false;
        }
    }
</script>

<svelte:head><title>Profil · Voluntrack</title></svelte:head>
<OrgHeader title="Profil" />
<div class="mx-auto w-full max-w-3xl p-4 md:p-8">
    <Card.Root class="bg-background">
        <Card.Content class="grid gap-6 p-6">
            <div class="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                <Avatar.Root class="size-24">
                    {#if org.logoUrl}<Avatar.Image
                            src={org.logoUrl}
                            alt="Fotografia organizației"
                            class="object-cover"
                        />{/if}
                    <Avatar.Fallback class="text-2xl">{initials(org.name)}</Avatar.Fallback>
                </Avatar.Root>
                <div class="min-w-0 flex-1">
                    <h2 class="text-xl font-bold">{org.name}</h2>
                    <p class="text-sm wrap-anywhere text-muted-foreground">{data.account?.email}</p>
                </div>
                <Button
                    variant="outline"
                    class="h-10 text-sm"
                    onclick={() => {
                        file = undefined;
                        error = "";
                        open = true;
                    }}><CameraIcon /> Schimbă fotografia</Button
                >
            </div>
            <div class="border-t pt-5">
                <h3 class="font-bold">Despre organizație</h3>
                <p class="my-2 text-sm text-muted-foreground">
                    {org.city} · Înființată în {org.foundedYear}
                </p>
                <p class="text-sm leading-relaxed">{org.about}</p>
            </div>
        </Card.Content>
    </Card.Root>
</div>
<EditorOverlay
    bind:open
    title="Fotografia organizației"
    description="Alege o imagine JPG, PNG sau WebP de cel mult 5 MB. Imaginea va fi decupată central."
>
    <form class="grid gap-5" onsubmit={save}>
        {#if file && preview}<img
                src={preview}
                alt="Previzualizare"
                class="mx-auto size-28 rounded-full object-cover"
            />{/if}
        <Field.Field>
            <Field.Label for="photo">Fotografie de profil</Field.Label>
            <Input
                id="photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                disabled={busy}
                class="h-11 py-2 text-sm"
                onchange={(e) => {
                    const selected = e.currentTarget.files?.[0];
                    error =
                        selected && selected.size > 5 * 1024 * 1024
                            ? "Imaginea depășește 5 MB."
                            : "";
                    file = error ? undefined : selected;
                }}
            />
            {#if error}<Field.Error>{error}</Field.Error>{/if}
        </Field.Field>
        <Button type="submit" class="h-11 text-sm" disabled={!file || busy}>Salvează</Button>
    </form>
</EditorOverlay>
