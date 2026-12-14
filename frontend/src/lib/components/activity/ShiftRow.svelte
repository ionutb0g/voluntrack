<script lang="ts">
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import { startLabel } from "#lib/format.ts";
    import { applyToShift, withdrawFromShift } from "#lib/api/activities.ts";
    import { Button, buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import * as Item from "#lib/components/ui/item/index.ts";
    import { Spinner } from "#lib/components/ui/spinner/index.ts";
    import type { Shift } from "#lib/types.ts";
    import { ClockIcon, GemIcon, UsersIcon } from "@lucide/svelte";
    import { toast } from "svelte-sonner";
    import ShiftStatusBadge from "./ShiftStatusBadge.svelte";

    let {
        shift,
        readOnly,
        onchange,
    }: {
        shift: Shift;
        readOnly: boolean;
        /** Called after apply/withdraw so the owner can refetch the activity. */
        onchange: () => Promise<unknown> | void;
    } = $props();

    let open = $state(false);
    let busy = $state(false);

    const timeFmt = new Intl.DateTimeFormat("ro", {
        hour: "2-digit",
        minute: "2-digit",
    });
    const dayFmt = new Intl.DateTimeFormat("ro", {
        weekday: "short",
        day: "numeric",
        month: "short",
    });
    const longDayFmt = new Intl.DateTimeFormat("ro", {
        weekday: "long",
        day: "numeric",
        month: "long",
    });
    const hoursFmt = new Intl.NumberFormat("ro", { maximumFractionDigits: 1 });

    const start = $derived(new Date(shift.startsAt));
    const end = $derived(new Date(shift.endsAt));
    const hours = $derived((end.getTime() - start.getTime()) / 36e5);
    const full = $derived(shift.spotsLeft === 0);
    const interval = $derived(`${timeFmt.format(start)}–${timeFmt.format(end)}`);
    // A withdrawn application behaves like no application: the volunteer can apply again.
    const status = $derived(
        shift.myApplication?.status === "withdrawn" ? null : (shift.myApplication?.status ?? null),
    );
    const position = $derived(shift.myApplication?.waitlistPosition);

    /** "joi, 17 dec. · 09:00–12:00", used in toasts. */
    const when = $derived(`${dayFmt.format(start)} · ${interval}`);

    async function apply() {
        busy = true;
        try {
            const app = await applyToShift(shift.id);
            await onchange();
            open = false;
            if (app.status === "waitlisted") {
                toast.success("Ești pe lista de așteptare", {
                    description: `Locul #${app.waitlistPosition} · ${when}`,
                });
            } else {
                toast.success("Ai aplicat la tură", {
                    description: `${when}. Te anunțăm când ești confirmat.`,
                });
            }
        } catch (error) {
            toast.error("Nu am putut trimite aplicația", {
                description: error instanceof Error ? error.message : "Încearcă din nou.",
            });
        } finally {
            busy = false;
        }
    }

    async function withdraw() {
        const wasWaitlisted = status === "waitlisted";
        busy = true;
        try {
            await withdrawFromShift(shift.id);
            await onchange();
            open = false;
            toast(wasWaitlisted ? "Ai ieșit de pe lista de așteptare" : "Te-ai retras de la tură", {
                description: when,
            });
        } catch {
            toast.error("Nu am putut anula aplicația", {
                description: "Încearcă din nou.",
            });
        } finally {
            busy = false;
        }
    }
</script>

<!-- Three columns (1fr 2fr 1fr) split by vertical lines; outer columns hug the edges so they line up
     with the interval (left) and the badge (right). `large` is the drawer version. -->
{#snippet stats(large: boolean)}
    <div
        class={[
            "grid grid-cols-[1fr_2fr_1fr] divide-x text-center",
            large ? "rounded-lg border px-4 py-3" : "text-sm text-muted-foreground",
        ]}
    >
        <div class="flex flex-col items-start gap-0.5 pr-2 text-left">
            <span class="inline-flex items-center gap-1.5">
                <ClockIcon class="size-3.5 shrink-0" />{hoursFmt.format(hours)} h
            </span>
            {#if large}
                <span class="text-xs text-muted-foreground">Durată</span>
            {/if}
        </div>
        <div class="flex flex-col items-center gap-0.5 px-2">
            <span class={["inline-flex items-center gap-1.5", full && "text-destructive"]}>
                <UsersIcon class="size-3.5 shrink-0" />
                {full
                    ? "Complet"
                    : `${shift.spotsLeft} ${shift.spotsLeft === 1 ? "liber" : "libere"}`}
            </span>
            {#if large}
                <span class="text-xs text-muted-foreground">
                    din {shift.capacity} locuri
                </span>
            {/if}
        </div>
        <div class="flex flex-col items-end gap-0.5 pl-2 text-right">
            <span class="inline-flex items-center gap-1.5">
                <GemIcon class="size-3.5 shrink-0" />+{shift.gems}
            </span>
            {#if large}
                <span class="text-xs text-muted-foreground">Diamante</span>
            {/if}
        </div>
    </div>
{/snippet}

<!-- Separator lines come from here; the outer box and corners from the day group. -->
<div role="listitem" class="border-b last:border-b-0">
    <Item.Root size="sm" class="rounded-none border-0">
        {#snippet child({ props })}
            <button
                type="button"
                {...props}
                class="{props.class} text-left transition-colors active:bg-muted"
                onclick={() => (open = true)}
            >
                <Item.Content class="gap-2">
                    <div class="flex items-center justify-between gap-2">
                        <Item.Title class="tabular-nums">
                            <span>
                                <time datetime={shift.startsAt}>{timeFmt.format(start)}</time>–<time
                                    datetime={shift.endsAt}>{timeFmt.format(end)}</time
                                >
                            </span>
                        </Item.Title>
                        <ShiftStatusBadge application={shift.myApplication} />
                    </div>
                    {@render stats(false)}
                    {#if !readOnly && status === null && shift.conflict}
                        <span class="text-sm text-destructive">Suprapunere cu altă tură</span>
                    {/if}
                </Item.Content>
            </button>
        {/snippet}
    </Item.Root>
</div>

<Drawer.Root bind:open shouldScaleBackground={false}>
    <Drawer.Content>
        <Drawer.Header>
            <Drawer.Title class="text-lg font-bold first-letter:uppercase">
                {longDayFmt.format(start)}
            </Drawer.Title>
            <Drawer.Description class="tabular-nums">{interval}</Drawer.Description>
        </Drawer.Header>

        <div class="flex flex-col gap-3 px-4">
            {@render stats(true)}

            {#if !readOnly && status === null && shift.conflict}
                <p class="text-center text-sm">
                    Nu poți aplica. Tura se suprapune cu „{shift.conflict.title}” ({startLabel(
                        shift.conflict.startsAt,
                    )} – {startLabel(shift.conflict.endsAt)}).
                </p>
            {:else if status !== null || full}
                <div class="flex flex-col items-center gap-2 text-center text-muted-foreground">
                    <ShiftStatusBadge application={shift.myApplication} />
                    <p>
                        {#if status === "confirmed"}
                            Locul tău e confirmat. Ne vedem acolo!
                        {:else if status === "pending"}
                            Ai aplicat. Coordonatorul îți va confirma locul.
                        {:else if status === "waitlisted"}
                            Ești pe locul #{position} pe lista de așteptare. Te anunțăm dacă se eliberează
                            un loc.
                        {:else if status === "declined"}
                            Aplicația ta nu a fost acceptată pentru această tură.
                        {:else}
                            Tura e completă. Poți intra pe lista de așteptare.
                        {/if}
                    </p>
                </div>
            {/if}
        </div>

        <Drawer.Footer class="pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
            {#if readOnly}
                <p class="text-center text-sm">Coordonezi această activitate.</p>
            {:else if status === null}
                <Button
                    size="lg"
                    class="h-12 text-base"
                    disabled={busy || !!shift.conflict}
                    onclick={apply}
                >
                    {#if busy}<Spinner data-icon="inline-start" />{/if}
                    {full ? "Intră pe lista de așteptare" : "Aplică"}
                </Button>
            {:else if status === "pending" || status === "waitlisted"}
                <ConfirmAction
                    nested
                    title={status === "pending"
                        ? "Retragi aplicația?"
                        : "Ieși de pe lista de așteptare?"}
                    description={status === "pending"
                        ? "Coordonatorul nu va mai putea aproba această cerere."
                        : "Îți vei pierde locul pe lista de așteptare."}
                    label={status === "pending" ? "Retrage" : "Ieși"}
                    onconfirm={withdraw}
                >
                    {#snippet children(ask)}
                        <Button
                            size="lg"
                            variant="destructive"
                            class="h-12 text-base"
                            disabled={busy}
                            onclick={ask}
                        >
                            {#if busy}<Spinner data-icon="inline-start" />{/if}
                            {status === "pending" ? "Retrage aplicația" : "Ieși de pe listă"}
                        </Button>
                    {/snippet}
                </ConfirmAction>
            {/if}
            <Drawer.Close
                class={buttonVariants({
                    variant: "outline",
                    size: "lg",
                    class: "h-12 text-base",
                })}
            >
                Închide
            </Drawer.Close>
        </Drawer.Footer>
    </Drawer.Content>
</Drawer.Root>
