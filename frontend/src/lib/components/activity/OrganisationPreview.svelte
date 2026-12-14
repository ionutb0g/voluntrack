<script lang="ts">
    import { getOrganisationProfile } from "#lib/api/profiles.ts";
    import { initials } from "#lib/format.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import { buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import { Skeleton } from "#lib/components/ui/skeleton/index.ts";
    import type { Organisation, OrganisationProfile } from "#lib/types.ts";
    import { ChevronRightIcon, GemIcon } from "@lucide/svelte";

    // The organisation row on the activity screen; tapping it opens a preview drawer.
    let { organisation }: { organisation: Organisation } = $props();

    let open = $state(false);
    // Fetched the first time the drawer opens, then kept.
    let profile = $state<Promise<OrganisationProfile | null>>();
    function show() {
        profile ??= getOrganisationProfile(organisation.id);
        open = true;
    }

    const numFmt = new Intl.NumberFormat("ro");
    const dateFmt = new Intl.DateTimeFormat("ro", { day: "numeric", month: "short" });
</script>

{#snippet logo(size: string)}
    <Avatar.Root class={size}>
        {#if organisation.logoUrl}
            <Avatar.Image src={organisation.logoUrl} alt="" />
        {/if}
        <Avatar.Fallback>{initials(organisation.name)}</Avatar.Fallback>
    </Avatar.Root>
{/snippet}

<button
    type="button"
    class="-mx-2 flex items-center gap-2 self-start rounded-md px-2 py-1 text-sm transition-colors active:bg-muted"
    onclick={show}
>
    {@render logo("size-6 text-[0.6rem]")}
    <span class="font-medium">{organisation.name}</span>
    <ChevronRightIcon class="size-4 text-muted-foreground" />
</button>

<Drawer.Root bind:open shouldScaleBackground={false}>
    <Drawer.Content>
        <Drawer.Header class="items-center">
            {@render logo("size-16 text-lg")}
            <Drawer.Title class="mt-2 text-lg font-bold">{organisation.name}</Drawer.Title>
            <Drawer.Description>
                {#await profile}
                    Se încarcă…
                {:then p}
                    {#if p}{p.city} · din {p.foundedYear}{/if}
                {/await}
            </Drawer.Description>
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
                            <span class="font-semibold">{p.upcomingActivities.length}</span>
                            <span class="text-xs text-muted-foreground">Activități</span>
                        </div>
                        <div class="flex flex-col">
                            <span class="font-semibold">{numFmt.format(p.volunteerCount)}</span>
                            <span class="text-xs text-muted-foreground">Voluntari</span>
                        </div>
                        <div class="flex flex-col">
                            <span class="font-semibold">{numFmt.format(p.likes)}</span>
                            <span class="text-xs text-muted-foreground">Aprecieri</span>
                        </div>
                    </div>

                    <p class="text-muted-foreground">{p.about}</p>

                    <p class="flex items-center gap-2 text-sm">
                        <GemIcon class="size-4 shrink-0" />
                        {p.gemRatePerHour} diamante pentru fiecare oră de voluntariat
                    </p>

                    {#if p.upcomingActivities.length}
                        <section class="flex flex-col gap-2">
                            <h3 class="text-sm font-semibold text-muted-foreground">
                                Activități
                            </h3>
                            <ul class="flex flex-col divide-y rounded-lg border">
                                {#each p.upcomingActivities as a (a.id)}
                                    <li class="flex items-center justify-between gap-3 px-3 py-2.5">
                                        <span class="truncate">{a.title}</span>
                                        {#if a.startsAt}
                                            <span class="shrink-0 text-sm text-muted-foreground">
                                                {dateFmt.format(new Date(a.startsAt))}
                                            </span>
                                        {/if}
                                    </li>
                                {/each}
                            </ul>
                        </section>
                    {/if}
                {:else}
                    <p class="text-center text-muted-foreground">
                        Nu am găsit detalii despre această organizație.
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
