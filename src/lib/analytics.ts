import type { PostHog, Properties } from "posthog-js";

/** Previews and local builds stay out of the numbers. */
const HOST = "opendata.manuelcerezo.com";

let client: Promise<PostHog> | undefined;

/** Cookieless: nothing is stored on the device, so no banner is needed. */
async function load(token: string): Promise<PostHog> {
  const { default: posthog } = await import("posthog-js");
  posthog.init(token, {
    api_host: import.meta.env.VITE_POSTHOG_HOST,
    defaults: "2026-08-30",
    cookieless_mode: "always",
    person_profiles: "never",
    disable_session_recording: true,
    disable_surveys: true,
    // No remote settings: fewer requests, and clicks don't depend on them loading.
    advanced_disable_flags: true,
  });
  return posthog;
}

/** Page views are captured on their own, including route changes. */
export function startAnalytics() {
  const token: string | undefined = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  if (!token || location.hostname !== HOST) return;
  const start = () => {
    client = load(token);
    // Blocked or offline: the site works the same.
    client.catch(() => {});
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}

export function track(event: string, properties?: Properties) {
  client?.then((posthog) => posthog.capture(event, properties)).catch(() => {});
}
