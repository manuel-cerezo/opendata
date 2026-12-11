import type { PostHog, Properties } from "posthog-js";

/** Previews and local builds stay out of the numbers. */
const HOST = "opendata.manuelcerezo.com";

/** Whoever opens the site once with ?no-contar stops being counted on that browser. */
const OPT_OUT = "no-contar";

let client: Promise<PostHog> | undefined;

function optedOut(): boolean {
  try {
    if (new URLSearchParams(location.search).has(OPT_OUT)) localStorage.setItem(OPT_OUT, "1");
    return localStorage.getItem(OPT_OUT) !== null;
  } catch {
    return false;
  }
}

/** Two-letter country, from Cloudflare: PostHog can't tell it without cookies. */
async function country(): Promise<string | undefined> {
  try {
    const response = await fetch("/cdn-cgi/trace", { signal: AbortSignal.timeout(2000) });
    return /^loc=([A-Z]{2})$/m.exec(await response.text())?.[1];
  } catch {
    return undefined;
  }
}

/** Cookieless: nothing is stored on the device, so no banner is needed. */
async function load(token: string): Promise<PostHog> {
  const [{ default: posthog }, code] = await Promise.all([import("posthog-js"), country()]);
  posthog.init(token, {
    api_host: import.meta.env.VITE_POSTHOG_HOST,
    defaults: "2026-08-30",
    cookieless_mode: "always",
    person_profiles: "never",
    disable_session_recording: true,
    disable_surveys: true,
    // No remote settings: fewer requests, and clicks don't depend on them loading.
    advanced_disable_flags: true,
    capture_performance: { web_vitals: true, network_timing: false },
    capture_exceptions: true,
    before_send: (event) => {
      if (event && code) event.properties.$geoip_country_code = code;
      return event;
    },
  });
  return posthog;
}

/** Page views are captured on their own, including route changes. */
export function startAnalytics() {
  const token: string | undefined = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  if (!token || location.hostname !== HOST || optedOut()) return;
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

/** For the errors that don't reach the window because something already handles them. */
export function trackError(error: unknown) {
  client?.then((posthog) => posthog.captureException(error)).catch(() => {});
}
