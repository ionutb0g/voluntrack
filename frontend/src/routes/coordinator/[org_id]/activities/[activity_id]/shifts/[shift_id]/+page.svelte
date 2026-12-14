<script lang="ts">
    import { backToParent } from "#lib/navigation/coordinator.ts";
    import { page } from "$app/state";
    import { goto } from "$app/navigation";
    import * as Tabs from "#lib/components/ui/tabs/index.ts";
    import AttendanceList from "#lib/components/coordinator/AttendanceList.svelte";
    import { clock } from "#lib/clock.svelte.ts";
    import { refreshAll } from "$app/navigation";
    import { ArrowLeftIcon, CheckIcon } from "@lucide/svelte";
    import { toast } from "svelte-sonner";
    import { reviewApplication } from "#lib/api/activities.ts";
    import { startLabel, initials } from "#lib/format.ts";
    import { Button } from "#lib/components/ui/button/index.ts";
    import * as Avatar from "#lib/components/ui/avatar/index.ts";
    import ConfirmAction from "#lib/components/ConfirmAction.svelte";
    import type { PageProps } from "./$types";
    let { data }: PageProps = $props();
    const shift = $derived(data.shift);
    const confirmed = $derived(data.applicants.filter((a) => a.status === "confirmed"));
    const waiting = $derived(
        confirmed.filter(
            (a) => a.attendance && !a.attendance.rejected && !a.attendance.clockedInAt,
        ),
    );
    const ended = $derived(clock.now >= Date.parse(shift.endsAt));
    const full = $derived(shift.confirmedCount >= shift.capacity);
    const groups = [
        ["pending", "Cereri în așteptare"],
        ["waitlisted", "Lista de așteptare"],
        ["confirmed", "Voluntari confirmați"],
        ["declined", "Cereri respinse"],
    ] as const;
    let busy = $state(false);
    async function review(id: string, decision: "confirmed" | "declined") {
        if (busy) return;
        busy = true;
        try {
            await reviewApplication(data.workspace.id, data.activity.id, shift.id, id, decision);
            toast.success(
                decision === "confirmed"
                    ? "Voluntarul a fost confirmat."
                    : "Cererea a fost respinsă.",
            );
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Nu am putut procesa cererea.");
        } finally {
            busy = false;
            await refreshAll();
        }
    }
</script>

<svelte:head><title>Tură · {shift.title}</title></svelte:head>
<header
    class="fixed inset-x-0 top-0 z-30 flex h-(--header-h) items-center gap-2 border-b bg-background px-2 pt-[env(safe-area-inset-top,0px)]"
>
    <Button size="icon" variant="ghost" aria-label="Ture" href={data.back} onclick={backToParent}
        ><ArrowLeftIcon class="size-5" /></Button
    >
    <span class="truncate font-heading font-semibold">{shift.title}</span>
</header>
<main
    class="mx-auto max-w-lg px-4 pt-[calc(var(--header-h)+1rem)] pb-[calc(env(safe-area-inset-bottom,0px)+2rem)]"
>
    <h1 class="my-2 text-xl font-black">
        {startLabel(shift.startsAt)} – {startLabel(shift.endsAt)}
    </h1>
    <p class="text-sm">{shift.locationName}</p>
    <p class="my-4 rounded-xl bg-muted p-3 text-sm font-semibold">
        {shift.confirmedCount} din {shift.capacity} locuri ocupate{full ? " · Tură completă" : ""}
    </p>
    <Tabs.Root
        value={page.url.searchParams.get("tab") === "attendance" ? "attendance" : "applications"}
        onValueChange={(tab) =>
            goto(page.url.pathname + (tab === "attendance" ? "?tab=attendance" : ""), {
                shallow: true,
                replace: true,
                state: page.state,
            })}
    >
        <Tabs.List
            variant="line"
            class="sticky top-(--header-h) z-10 grid w-full grid-cols-2 border-b bg-background group-data-horizontal/tabs:h-12"
        >
            <Tabs.Trigger value="applications">Înscrieri</Tabs.Trigger>
            <Tabs.Trigger value="attendance"
                >Prezență {#if waiting.length && !ended}({waiting.length}){/if}</Tabs.Trigger
            >
        </Tabs.List>
        <Tabs.Content value="attendance">
            <AttendanceList {shift} members={confirmed} />
        </Tabs.Content>
        <Tabs.Content value="applications">
            {#each groups as [status, label]}
                {@const members = data.applicants
                    .filter((a) => a.status === status)
                    .sort((a, b) => (a.waitlistPosition ?? 0) - (b.waitlistPosition ?? 0))}
                {#if members.length}
                    <section class="mt-6">
                        <h2 class="font-bold">{label} ({members.length})</h2>
                        <ul class="divide-y">
                            {#each members as person (person.id)}
                                <li class="flex flex-wrap items-center gap-3 py-3">
                                    <div class="flex min-w-0 flex-1 basis-36 items-center gap-2">
                                        <Avatar.Root
                                            ><Avatar.Fallback
                                                >{initials(person.name)}</Avatar.Fallback
                                            ></Avatar.Root
                                        >
                                        <span class="text-sm font-medium wrap-anywhere"
                                            >{person.name}</span
                                        >
                                    </div>
                                    {#if !ended && (status === "pending" || status === "waitlisted")}
                                        <div class="ml-auto flex gap-1">
                                            <ConfirmAction
                                                title="Respingi cererea?"
                                                description={`${person.name} nu va participa la această tură.`}
                                                label="Respinge cererea"
                                                onconfirm={() => review(person.id, "declined")}
                                            >
                                                {#snippet children(ask)}
                                                    <Button
                                                        variant="ghost"
                                                        class="h-11 text-sm text-destructive"
                                                        disabled={busy}
                                                        onclick={ask}>Respinge</Button
                                                    >
                                                {/snippet}
                                            </ConfirmAction>
                                            <Button
                                                class="h-11 text-sm"
                                                disabled={busy || full}
                                                onclick={() => review(person.id, "confirmed")}
                                                ><CheckIcon /> Confirmă</Button
                                            >
                                        </div>
                                    {/if}
                                </li>
                            {/each}
                        </ul>
                    </section>
                {/if}
            {/each}
            {#if !data.applicants.length}<p class="py-10 text-center text-sm text-muted-foreground">
                    Nu există încă înscrieri.
                </p>{/if}
        </Tabs.Content>
    </Tabs.Root>
</main>
