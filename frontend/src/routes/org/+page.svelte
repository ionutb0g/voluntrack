<script lang="ts">
    import { page } from "$app/state";
    import * as Tabs from "#lib/components/ui/tabs/index.ts";
    import { goto } from "$app/navigation";
    import { CalendarDaysIcon, ChevronRightIcon, FilePenLineIcon, PlusIcon } from "@lucide/svelte";
    import { createDraft, publicationMessage } from "#lib/api/publishing.ts";
    import { startLabel } from "#lib/format.ts";
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import EditorOverlay from "#lib/components/org/EditorOverlay.svelte";
    import { Button } from "#lib/components/ui/button/index.ts";
    import { Input } from "#lib/components/ui/input/index.ts";
    import { Badge } from "#lib/components/ui/badge/index.ts";
    import * as Item from "#lib/components/ui/item/index.ts";
    import * as Field from "#lib/components/ui/field/index.ts";
    import * as Empty from "#lib/components/ui/empty/index.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    let open = $state(false);
    let title = $state("");
    let error = $state("");
    let busy = $state(false);
    const filters = [
        { value: "all", label: "Toate", empty: "Nu ai activități" },
        { value: "drafts", label: "Ciorne", empty: "Nu ai ciorne" },
        { value: "published", label: "Publicate", empty: "Nu ai activități publicate" },
    ] as const;
    const active = $derived(
        page.url.searchParams.has("drafts")
            ? "drafts"
            : page.url.searchParams.get("status") === "published"
              ? "published"
              : "all",
    );

    function selectFilter(value: string) {
        const url = new URL(page.url.href);
        url.searchParams.delete("drafts");
        url.searchParams.delete("status");
        if (value === "drafts") url.searchParams.set("drafts", "1");
        if (value === "published") url.searchParams.set("status", "published");
        return goto(url, { shallow: true, replace: true });
    }

    async function create(event: SubmitEvent) {
        event.preventDefault();
        if (busy) return;
        busy = true;
        try {
            const id = await createDraft(title);
            open = false;
            await goto("/org/activities/" + id);
        } catch (e) {
            error = publicationMessage(e);
        } finally {
            busy = false;
        }
    }
</script>

<svelte:head><title>Activități · Voluntrack</title></svelte:head>
<OrgHeader title="Activități">
    <Button
        class="h-10 text-sm"
        aria-label="Adaugă activitate"
        onclick={() => {
            title = "";
            error = "";
            open = true;
        }}
    >
        <PlusIcon /> Adaugă<span class="hidden sm:inline"> activitate</span>
    </Button>
</OrgHeader>
<div class="mx-auto w-full max-w-5xl px-4 py-6 md:p-8">
    <Tabs.Root value={active} onValueChange={selectFilter} class="gap-4">
        <Tabs.List class="grid w-full grid-cols-3 group-data-horizontal/tabs:h-11 sm:w-fit">
            {#each filters as filter}
                <Tabs.Trigger value={filter.value} class="text-sm sm:px-5"
                    >{filter.label}</Tabs.Trigger
                >
            {/each}
        </Tabs.List>
        {#each filters as filter}
            <Tabs.Content value={filter.value}>
                {@render activityList(filter)}
            </Tabs.Content>
        {/each}
    </Tabs.Root>
</div>

{#snippet activityList(filter: (typeof filters)[number])}
    {@const activities =
        filter.value === "all"
            ? data.activities
            : data.activities.filter((a) => a.draft === (filter.value === "drafts"))}
    {#if activities.length}
        <Item.Group class="gap-0 divide-y overflow-hidden rounded-xl border">
            {#each activities as a (a.id)}
                <article>
                    <Item.Root class="rounded-none py-4 hover:bg-muted/60 md:px-5">
                        {#snippet child({ props })}
                            <a {...props} href="/org/activities/{a.id}">
                                <Item.Media
                                    class="hidden size-11 rounded-lg bg-muted sm:flex"
                                    variant="icon"
                                >
                                    {#if a.draft}<FilePenLineIcon />{:else}<CalendarDaysIcon />{/if}
                                </Item.Media>
                                <Item.Content class="min-w-0">
                                    <Item.Title
                                        class="line-clamp-none text-sm font-semibold wrap-anywhere md:text-base"
                                        >{a.title}</Item.Title
                                    >
                                    <Item.Description
                                        >{a.count
                                            ? startLabel(new Date(a.start).toISOString()) +
                                              " · " +
                                              a.count +
                                              (a.count === 1 ? " tură" : " ture")
                                            : "Fără ture"}</Item.Description
                                    >
                                </Item.Content>
                                <Badge
                                    variant={a.draft ? "secondary" : "outline"}
                                    class={a.draft
                                        ? ""
                                        : "border-primary/20 bg-primary/5 text-primary"}
                                    >{a.draft ? "Ciornă" : "Publicată"}</Badge
                                >
                                <ChevronRightIcon class="size-4 text-muted-foreground" />
                            </a>
                        {/snippet}
                    </Item.Root>
                </article>
            {/each}
        </Item.Group>
    {:else}
        <Empty.Root class="mt-12">
            <Empty.Header>
                <Empty.Media variant="icon"><FilePenLineIcon /></Empty.Media>
                <Empty.Title>{filter.empty}</Empty.Title>
                <Empty.Description>Adaugă o activitate pentru a începe.</Empty.Description>
            </Empty.Header>
        </Empty.Root>
    {/if}
{/snippet}
<EditorOverlay
    bind:open
    title="Activitate nouă"
    description="Alege un titlu. Activitatea rămâne privată până la publicare."
>
    <form onsubmit={create}>
        <Field.Group>
            <Field.Field>
                <Field.Label for="title">Titlu</Field.Label>
                <Input
                    id="title"
                    required
                    bind:value={title}
                    class="h-11 px-3 text-base"
                    placeholder="Plantăm copaci în parc"
                />
            </Field.Field>
            {#if error}<Field.Error>{error}</Field.Error>{/if}
            <Button class="h-11 text-sm" type="submit" disabled={busy || !title.trim()}
                >Creează ciorna</Button
            >
        </Field.Group>
    </form>
</EditorOverlay>
