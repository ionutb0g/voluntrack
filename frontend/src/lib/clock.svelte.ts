import { createSubscriber } from "svelte/reactivity";

// Ticks once a second, but only while something reactive is reading it.
const subscribe = createSubscriber((update) => {
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
});

/** Reactive current time in ms; re-renders readers every second. */
export const clock = {
    get now() {
        subscribe();
        return Date.now();
    },
};
