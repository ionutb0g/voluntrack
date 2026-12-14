<script lang="ts">
    import OrgHeader from "#lib/components/org/OrgHeader.svelte";
    import * as Item from "#lib/components/ui/item/index.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import { initials } from "#lib/format.ts";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
</script>

<OrgHeader title="Coordonatori" />
<Item.Group class="mx-auto w-full max-w-5xl divide-y p-4 md:p-8">
    {#each data.people as person}
        <Item.Root class="py-4">
            <Avatar.Root><Avatar.Fallback>{initials(person.name)}</Avatar.Fallback></Avatar.Root>
            <Item.Title class="text-base">{person.name}</Item.Title>
        </Item.Root>
    {:else}
        <Item.Description>Nu ai coordonatori.</Item.Description>
    {/each}
</Item.Group>
