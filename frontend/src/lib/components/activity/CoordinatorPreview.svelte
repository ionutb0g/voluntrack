<script lang="ts">
    import { getCoordinatorProfile } from "#lib/api/profiles.ts";
    import { initials } from "#lib/format.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import { buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import { Skeleton } from "#lib/components/ui/skeleton/index.ts";
    import type { CoordinatorProfile, Person } from "#lib/types.ts";
    import { ChevronRightIcon } from "@lucide/svelte";

    // One coordinator row on the activity screen; tapping it opens a preview drawer.
    let {
        person,
        organisationName,
    }: {
        person: Person;
        /** The activity's organisation, shown as the coordinator's context. */
        organisationName: string;
    } = $props();

    let open = $state(false);
    // Fetched the first time the drawer opens, then kept.
    let profile = $state<Promise<CoordinatorProfile | null>>();
    function show() {
        profile ??= getCoordinatorProfile(person.id);
        open = true;
    }

    const numFmt = new Intl.NumberFormat("ro");
</script>

{#snippet avatar(size: string)}
    <Avatar.Root class={size}>
        {#if person.avatarUrl}
            <Avatar.Image src={person.avatarUrl} alt="" />
        {/if}
        <Avatar.Fallback>{initials(person.name)}</Avatar.Fallback>
    </Avatar.Root>
{/snippet}

<button
    type="button"
    class="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-1.5 text-left transition-colors active:bg-muted"
    onclick={show}
>
    {@render avatar("")}
    <span class="flex-1 font-medium">{person.name}</span>
    <ChevronRightIcon class="size-4 text-muted-foreground" />
</button>

<Drawer.Root bind:open shouldScaleBackground={false}>
    <Drawer.Content>
        <Drawer.Header class="items-center">
            {@render avatar("size-16 text-lg")}
            <Drawer.Title class="mt-2 text-lg font-bold">{person.name}</Drawer.Title>
            <Drawer.Description>Coordonator · {organisationName}</Drawer.Description>
        </Drawer.Header>

        <div class="flex min-h-0 flex-col gap-4 overflow-y-auto px-4">
            {#await profile}
                <Skeleton class="h-16 w-full rounded-lg" />
                <Skeleton class="h-4 w-full" />
                <Skeleton class="h-4 w-2/3" />
            {:then p}
                {#if p}
                    <div class="grid grid-cols-3 divide-x rounded-lg border py-3 text-center">
                        <div class="flex flex-col">
                            <span class="font-semibold">{p.activitiesCoordinated}</span>
                            <span class="text-xs text-muted-foreground">Activități</span>
                        </div>
                        <div class="flex flex-col">
                            <span class="font-semibold">{numFmt.format(p.volunteersGuided)}</span>
                            <span class="text-xs text-muted-foreground">Voluntari</span>
                        </div>
                        <div class="flex flex-col">
                            <span class="font-semibold">{p.joinedYear}</span>
                            <span class="text-xs text-muted-foreground">Membru din</span>
                        </div>
                    </div>
                    <p class="text-muted-foreground">{p.bio}</p>
                {:else}
                    <p class="text-center text-muted-foreground">
                        Nu am găsit detalii despre acest coordonator.
                    </p>
                {/if}
            {:catch}
                <p class="text-center text-muted-foreground">
                    Nu am putut încărca detaliile. Încearcă din nou.
                </p>
            {/await}
        </div>

        <Drawer.Footer class="pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            <Drawer.Close
                class={buttonVariants({ variant: "outline", size: "lg", class: "h-12 text-base" })}
            >
                Închide
            </Drawer.Close>
        </Drawer.Footer>
    </Drawer.Content>
</Drawer.Root>
