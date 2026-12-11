import type { PostHog, Properties } from "posthog-js";

/** Previews and local builds stay out of the numbers. */
const HOST = "opendata.manuelcerezo.com";

/** Whoever opens the site once with ?no-contar stops being counted on that browser. */
const OPT_OUT = "no-contar";

let client: Promise<PostHog> | undefined;
let lastPage: string | undefined;

function optedOut(): boolean {
  const excluded = new URLSearchParams(location.search).has(OPT_OUT);
  try {
    if (excluded) localStorage.setItem(OPT_OUT, "1");
    return excluded || localStorage.getItem(OPT_OUT) !== null;
  } catch {
    return excluded;
  }
}

/** Cloudflare's two-letter country; never send the trace's IP or other fields. */
async function country(): Promise<string | undefined> {
  try {
    const response = await fetch("/cdn-cgi/trace", { signal: AbortSignal.timeout(2000) });
    if (!response.ok) return undefined;
    return /^loc=([A-Z]{2})$/m.exec(await response.text())?.[1];
  } catch {
    return undefined;
  }
}

/** No analytics cookies, persistent identifiers, person profiles or recordings. */
async function load(token: string): Promise<PostHog> {
  let code: string | undefined;
  // Country enrichment must not hold up the first pageview or early interactions.
  void country().then((value) => { code = value; });
  const { default: posthog } = await import("posthog-js");
  posthog.init(token, {
    api_host: import.meta.env.VITE_POSTHOG_HOST,
    defaults: "2026-08-30",
    cookieless_mode: "always",
    person_profiles: "never",
    // The router explicitly reports completed navigations, including teletext.
    capture_pageview: false,
    capture_pageleave: true,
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

/** Starts once, without waiting for images or other window.load resources. */
export function startAnalytics() {
  const token: string | undefined = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN;
  if (client || !token || location.hostname !== HOST || optedOut()) return;
  client = load(token);
  // Blocked or offline: the site works the same.
  client.catch(() => {});
  trackPageview();
}

/** Queue the actual URL now, even while the SDK is loading. Ignore hash-only changes. */
export function trackPageview() {
  if (!client) return;
  const url = new URL(location.href);
  url.hash = "";
  if (lastPage === url.href) return;
  lastPage = url.href;
  track("$pageview", { $current_url: url.href, $pathname: url.pathname, $host: url.host });
}

export function track(event: string, properties?: Properties) {
  client?.then((posthog) => posthog.capture(event, properties)).catch(() => {});
}

/** For the errors that don't reach the window because something already handles them. */
export function trackError(error: unknown) {
  client?.then((posthog) => posthog.captureException(error)).catch(() => {});
}
