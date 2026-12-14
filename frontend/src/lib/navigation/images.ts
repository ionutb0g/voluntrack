/**
 * Resolves once the on-screen <img>s are decoded, or after `timeout` ms.
 * Used before a View Transition snapshots a freshly mounted page, so images
 * don't pop in after the animation.
 */
export function visibleImagesReady(timeout = 300) {
    const visible = Array.from(document.images).filter((img) => {
        const r = img.getBoundingClientRect();
        return r.bottom > 0 && r.top < innerHeight && r.width > 0;
    });
    if (visible.length === 0) return Promise.resolve();
    for (const img of visible) img.loading = "eager"; // lazy ones may not have started yet
    return Promise.race([
        Promise.allSettled(visible.map((img) => img.decode())),
        new Promise((r) => setTimeout(r, timeout)),
    ]);
}
