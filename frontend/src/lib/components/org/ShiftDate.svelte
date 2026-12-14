<script lang="ts">
    import { getLocalTimeZone, type DateValue } from "@internationalized/date";
    import { CalendarDaysIcon } from "@lucide/svelte";
    import { IsMobile } from "#lib/hooks/is-mobile.svelte.ts";
    import { Calendar, Day } from "../ui/calendar/index.ts";
    import * as Drawer from "../ui/drawer/index.ts";
    import * as Popover from "../ui/popover/index.ts";
    import { buttonVariants } from "../ui/button/index.ts";

    let {
        label,
        value,
        minValue,
        maxValue,
        disabled = false,
        existing,
        select,
    }: {
        label: string;
        value: DateValue | undefined;
        minValue: DateValue;
        maxValue?: DateValue;
        disabled?: boolean;
        existing: Set<string>;
        select: (day: DateValue) => void;
    } = $props();

    const mobile = new IsMobile();
    const format = new Intl.DateTimeFormat("ro-RO", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
    const trigger = buttonVariants({
        variant: "outline",
        class: "w-full min-w-0 justify-start gap-2 h-11 px-2.5 text-sm font-normal",
    });
    let open = $state(false);
    function choose(day: DateValue | undefined) {
        if (day) select(day);
        open = false;
    }
</script>

{#snippet caption()}
    <CalendarDaysIcon aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
    <span class="truncate"
        >{value ? format.format(value.toDate(getLocalTimeZone())) : "Alege data"}</span
    >
{/snippet}

{#snippet picker()}
    <Calendar
        type="single"
        {value}
        onValueChange={choose}
        {minValue}
        {maxValue}
        placeholder={value &&
        value.compare(minValue) >= 0 &&
        (!maxValue || value.compare(maxValue) <= 0)
            ? value
            : minValue}
        locale="ro-RO"
        weekStartsOn={1}
        fixedWeeks={mobile.current}
        disableDaysOutsideMonth
        class="mx-auto w-fit [--cell-size:min(11vw,2.25rem)]"
    >
        {#snippet day({ day })}
            <Day
                class={[
                    "[&[data-today]:not([data-selected])]:bg-muted! [&[data-today]:not([data-selected])]:text-foreground! data-selected:hover:text-primary-foreground!",
                    existing.has(day.toString()) &&
                        "relative after:absolute after:bottom-0.5 after:size-1 after:rounded-full after:bg-current",
                ]}
            />
        {/snippet}
    </Calendar>
{/snippet}

{#if mobile.current}
    <Drawer.NestedRoot bind:open shouldScaleBackground={false} repositionInputs={false}>
        <Drawer.Trigger {disabled} type="button" class={trigger} aria-label={label}
            >{@render caption()}</Drawer.Trigger
        >
        <Drawer.Content>
            <Drawer.Header class="pb-0">
                <Drawer.Title class="text-lg font-bold">{label}</Drawer.Title>
                <Drawer.Description class="sr-only">Selectează o singură zi.</Drawer.Description>
            </Drawer.Header>
            <div
                data-vaul-no-drag
                class="touch-pan-y overflow-y-auto pb-[calc(1rem+env(safe-area-inset-bottom))]"
            >
                {@render picker()}
            </div>
        </Drawer.Content>
    </Drawer.NestedRoot>
{:else}
    <Popover.Root bind:open>
        <Popover.Trigger {disabled} type="button" class={trigger} aria-label={label}
            >{@render caption()}</Popover.Trigger
        >
        <Popover.Content align="start" class="w-auto p-0" collisionPadding={12}>
            {@render picker()}
        </Popover.Content>
    </Popover.Root>
{/if}
