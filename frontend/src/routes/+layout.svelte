<script lang="ts">
	import "./layout.css";
	import favicon from "#lib/assets/favicon.svg";
	import type { LayoutProps } from "./$types";
	import { pwaInfo } from "virtual:pwa-info";
	import { Toaster } from "#lib/components/ui/sonner/index.ts";
	import { page } from "$app/state";
	import TabBar from "#lib/components/TabBar.svelte";
	import ActivityLayer from "#lib/components/activity/ActivityLayer.svelte";
	import { watchChallenges } from "#lib/api/challenges.ts";
	import { watchAttendance } from "#lib/api/attendance.ts";
	import { layer, refreshActivity } from "#lib/navigation/activity-layer.svelte.ts";
	import ClockInFab from "#lib/components/shifts/ClockInFab.svelte";
	import { onMount } from "svelte";
	import { onApplicationsChanged } from "#lib/api/mock/db.ts";
	import { onPublication } from "#lib/api/mock/publications.ts";
	import { onNavigate, refreshAll } from "$app/navigation";
	import { visibleImagesReady } from "#lib/navigation/images.ts";

	let { children, data }: LayoutProps = $props();

	const TAB_ROOTS = ["/", "/shifts", "/rewards", "/profile"];
	function sameTabGroup(from: string, to: string) {
		if (TAB_ROOTS.includes(from) && TAB_ROOTS.includes(to)) return true;
		const coordinator = /^\/coordinator\/([^/]+)(?:\/profile)?$/;
		const org = coordinator.exec(from)?.[1];
		return !!org && coordinator.exec(to)?.[1] === org;
	}
	const showTabBar = $derived(TAB_ROOTS.includes(page.url.pathname));
	const covered = $derived(!!page.state.activity);

	onMount(() => watchChallenges(() => void (page.state.activity ? refreshActivity() : refreshAll())));
	onMount(() => watchAttendance(() => void (page.state.activity ? refreshActivity() : refreshAll())));
	onMount(() => onApplicationsChanged(() => void refreshAll()));
	onMount(() => onPublication(() => void refreshAll()));

	onNavigate((navigation) => {
		const from = navigation.from?.url.pathname;
		const to = navigation.to?.url.pathname;
		if (
			!document.startViewTransition ||
			(navigation.type === "popstate" && layer.instant) ||
			!from ||
			!to ||
			from === to
		) {
			return;
		}
		const detail = /^\/coordinator\/[^/]+(?:\/activities\/[^/]+(?:\/shifts\/[^/]+)?)?$/;
		const root = document.documentElement;
		const tabs = sameTabGroup(from, to);
		if (!tabs && (!detail.test(from) || !detail.test(to) ||
			!(to.startsWith(from + "/") || from.startsWith(to + "/")))) return;
		const key = tabs ? "tabTransition" : "detailTransition";
		root.dataset[key] = tabs ? "" : to.length > from.length ? "push" : "pop";
		return new Promise((resolve) => {
			const transition = document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
				await visibleImagesReady();
			});
			transition.finished.finally(
				() => delete root.dataset[key],
			);
		});
	});
</script>

<svelte:window onpageshow={(event) => { if (event.persisted) location.reload(); }} />

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#121212" />
	<link rel="apple-touch-icon" href="apple-touch-icon.png" />
	{#if pwaInfo}
		<link rel="manifest" href={pwaInfo.webManifest.href} />
	{/if}
</svelte:head>

<div
	class="contents"
	inert={covered}
	data-covered={covered ? "" : undefined}
	data-instant={layer.instant ? "" : undefined}
>
	{@render children()}
	{#if showTabBar}
		<TabBar />
		{#if data.nextShift}
			<ClockInFab item={data.nextShift} />
			<!-- Extra scroll room so the button never covers the end of a list. -->
			<div class="h-20" aria-hidden="true"></div>
		{/if}
	{/if}
</div>

<ActivityLayer />

<!-- Top, below the notch: stays clear of the tab bar and of bottom drawers' buttons. -->
<Toaster
	position="top-center"
	offset={{ top: "calc(env(safe-area-inset-top, 0px) + 8px)" }}
	mobileOffset={{ top: "calc(env(safe-area-inset-top, 0px) + 8px)" }}
/>
