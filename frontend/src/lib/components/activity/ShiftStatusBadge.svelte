<script lang="ts">
    import Badge from "#lib/components/ui/badge/badge.svelte";
    import type { MyApplication } from "#lib/types.ts";
    import { CheckIcon, HourglassIcon, ListOrderedIcon, XIcon } from "@lucide/svelte";

    // The volunteer's status for one shift. Renders nothing without an application.
    // `iconOnly`: compact round version for dense lists (label kept for screen readers).
    let {
        application,
        iconOnly = false,
    }: { application: MyApplication | null; iconOnly?: boolean } = $props();

    const label = $derived(
        application?.status === "confirmed"
            ? "Confirmat"
            : application?.status === "pending"
              ? "Aplicat, așteaptă confirmarea"
              : application?.status === "waitlisted"
                ? `Pe lista de așteptare, locul ${application.waitlistPosition}`
                : application?.status === "declined"
                  ? "Respins"
                  : null,
    );
</script>

{#if iconOnly}
    {#if label}
        <span
            role="img"
            aria-label={label}
            title={label}
            class={[
                "inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-full",
                application?.status === "confirmed" && "bg-primary text-primary-foreground",
                application?.status === "pending" && "bg-secondary text-secondary-foreground",
                application?.status === "waitlisted" && "border px-2.5 text-sm font-semibold",
                application?.status === "declined" && "bg-destructive/15 text-destructive",
            ]}
        >
            {#if application?.status === "confirmed"}
                <CheckIcon class="size-4" strokeWidth={2.5} />
            {:else if application?.status === "pending"}
                <HourglassIcon class="size-4" />
            {:else if application?.status === "waitlisted"}
                <ListOrderedIcon class="size-4" />{application.waitlistPosition}
            {:else}
                <XIcon class="size-4" strokeWidth={2.5} />
            {/if}
        </span>
    {/if}
{:else if application?.status === "confirmed"}
    <Badge><CheckIcon data-icon="inline-start" />Confirmat</Badge>
{:else if application?.status === "pending"}
    <Badge variant="secondary">Aplicat</Badge>
{:else if application?.status === "waitlisted"}
    <Badge variant="outline">
        <HourglassIcon data-icon="inline-start" />Așteptare #{application.waitlistPosition}
    </Badge>
{:else if application?.status === "declined"}
    <Badge variant="destructive">Respins</Badge>
{/if}
