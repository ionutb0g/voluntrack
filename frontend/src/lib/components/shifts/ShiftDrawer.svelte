<script lang="ts">
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import ShiftStatusBadge from "#lib/components/activity/ShiftStatusBadge.svelte";
    import { Button, buttonVariants } from "#lib/components/ui/button/index.ts";
    import * as Drawer from "#lib/components/ui/drawer/index.ts";
    import { Spinner } from "#lib/components/ui/spinner/index.ts";
    import { clock } from "#lib/clock.svelte.ts";
    import { clockInPhase } from "#lib/clock-in.ts";
    import { clockLabel, durationLabel, intervalLabel, startLabel } from "#lib/format.ts";
    import { openActivity } from "#lib/navigation/activity-layer.svelte.ts";
    import { clockInWithToast, clockOutWithToast } from "#lib/navigation/clock-in-actions.ts";
    import type { MyShift } from "#lib/types.ts";
    import { CalendarIcon, ClockIcon, MapPinIcon, TimerIcon, TimerOffIcon } from "@lucide/svelte";

    // One of my shifts: details, clock-in / clock-out, and a way to the activity.
    let { item, open = $bindable(false) }: { item: MyShift | null; open?: boolean } = $props();

    let busy = $state(false);

    const status = $derived(item?.shift.myApplication?.status);
    const phase = $derived(
        item && status === "confirmed" ? clockInPhase(item.shift, clock.now) : null,
    );

    async function run(action: (item: MyShift) => Promise<void>) {
        if (!item) return;
        busy = true;
        await action(item);
        busy = false;
        open = false;
    }

    function viewActivity(e: MouseEvent & { currentTarget: HTMLAnchorElement }) {
        open = false;
        openActivity(e);
    }

    const bigButton = "h-12 w-full text-base";
</script>

<Drawer.Root bind:open shouldScaleBackground={false}>
    <Drawer.Content>
        {#if item}
            <Drawer.Header>
                <Drawer.Title class="text-lg font-bold">{item.activity.title}</Drawer.Title>
                <Drawer.Description>{item.activity.organisationName}</Drawer.Description>
            </Drawer.Header>

            <div class="flex flex-col gap-4 px-4">
                <ul class="flex flex-col gap-2 rounded-lg border p-3 text-sm">
                    <li class="flex items-center gap-2">
                        <CalendarIcon class="size-4 shrink-0" />
                        {startLabel(item.shift.startsAt)}
                    </li>
                    <li class="flex items-center gap-2 tabular-nums">
                        <ClockIcon class="size-4 shrink-0" />
                        {intervalLabel(item.shift.startsAt, item.shift.endsAt)} ·
                        {durationLabel(item.shift.startsAt, item.shift.endsAt)}
                    </li>
                    <li class="flex items-center gap-2">
                        <MapPinIcon class="size-4 shrink-0" />
                        {item.activity.locationName}
                    </li>
                </ul>

                <div class="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <ShiftStatusBadge application={item.shift.myApplication} />
                    {#if status === "pending"}
                        Așteaptă confirmarea coordonatorului.
                    {:else if status === "waitlisted"}
                        Te anunțăm dacă se eliberează un loc.
                    {:else if phase?.phase === "later" || phase?.phase === "countdown"}
                        Poți face clock in cu 5 minute înainte de început.
                    {:else if phase?.phase === "pending"}
                        Pontajul așteaptă validarea coordonatorului.
                    {:else if phase?.phase === "open" && item.shift.attendance?.rejected}
                        Pontaj respins. Poți încerca din nou.
                    {:else if phase?.phase === "open"}
                        {phase.msUntilStart > 0
                            ? `Tura începe în ${clockLabel(phase.msUntilStart)}.`
                            : "Tura a început."}
                    {:else if phase?.phase === "on-shift"}
                        <span class="tabular-nums">
                            Ești în tură de {clockLabel(phase.msOnShift)}.
                        </span>
                    {:else if phase?.phase === "done"}
                        Tura s-a încheiat.
                    {/if}
                </div>
            </div>

            <Drawer.Footer class="pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]">
                {#if phase?.phase === "on-shift"}
                    <ConfirmAction
                        nested
                        required={clock.now < Date.parse(item.shift.endsAt)}
                        title="Închei tura mai devreme?"
                        description="Pontajul se va opri acum. Nu vei putea relua această tură."
                        label="Încheie tura"
                        onconfirm={() => run((i) => clockOutWithToast(i.shift.id))}
                    >
                        {#snippet children(ask)}
                            <Button
                                variant="destructive"
                                class={bigButton}
                                disabled={busy}
                                onclick={ask}
                            >
                                {#if busy}<Spinner data-icon="inline-start" />{:else}<TimerOffIcon
                                        data-icon="inline-start"
                                    />{/if}
                                Clock out
                            </Button>
                        {/snippet}
                    </ConfirmAction>
                {:else if phase && phase.phase !== "done" && phase.phase !== "pending"}
                    <Button
                        class={bigButton}
                        disabled={busy || phase.phase !== "open"}
                        onclick={() => run((i) => clockInWithToast(i.shift.id, i.activity.title))}
                    >
                        {#if busy}<Spinner data-icon="inline-start" />{:else}<TimerIcon
                                data-icon="inline-start"
                            />{/if}
                        Clock in
                        {#if phase.phase === "countdown"}
                            <span class="tabular-nums opacity-80">
                                · {clockLabel(phase.msUntilStart)}
                            </span>
                        {/if}
                    </Button>
                {/if}
                <a
                    href="/activities/{item.activity.id}"
                    onclick={viewActivity}
                    class={buttonVariants({ variant: "outline", class: bigButton })}
                >
                    Vezi activitatea
                </a>
                <Drawer.Close class={buttonVariants({ variant: "ghost", class: bigButton })}>
                    Închide
                </Drawer.Close>
            </Drawer.Footer>
        {/if}
    </Drawer.Content>
</Drawer.Root>
