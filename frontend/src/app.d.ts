// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
/// <reference types="@unplugin-pwa/core/info" />
import type { ActivityDetail } from "#lib/types.ts";

declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    interface PageState {
      /** Set when an activity is opened as a shallow route on top of Explore. */
      coordinatorParent?: string;
      activity?: ActivityDetail;
    }
    // interface Platform {}
  }
}

export {};
