import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), captureException: vi.fn() }));
vi.mock("posthog-js", () => ({ default: sdk }));

const origin = "https://opendata.manuelcerezo.com";
function visit(path: string) {
  vi.stubGlobal("location", new URL(path, origin));
}

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("VITE_POSTHOG_PROJECT_TOKEN", "test-token");
  vi.stubEnv("VITE_POSTHOG_HOST", "https://eu.i.posthog.com");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("loc=ES\nip=192.0.2.1\n")));
  localStorage.clear();
  visit("/embalses");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("analytics", () => {
  it("starts before window.load even if country lookup is still pending", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    vi.mocked(fetch).mockReturnValue(new Promise(() => {}));
    const { startAnalytics, track } = await import("./analytics");
    startAnalytics();
    track("teletext_tuned", { page: 888 });
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(2));
    expect(sdk.capture).toHaveBeenNthCalledWith(1, "$pageview", expect.objectContaining({ $pathname: "/embalses" }));
    expect(sdk.capture).toHaveBeenNthCalledWith(2, "teletext_tuned", { page: 888 });
  });

  it("captures rapid route changes once each, including teletext and returning to a page", async () => {
    const { startAnalytics, trackPageview } = await import("./analytics");
    startAnalytics();
    startAnalytics();
    const paths = ["/embalses/cuenca/tajo", "/embalses/alcantara", "/embalses/teletexto/888", "/indicadores", "/embalses"];
    for (const path of paths) {
      visit(path);
      trackPageview();
      trackPageview();
    }
    visit("/embalses#datos");
    trackPageview();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(6));
    expect(sdk.init).toHaveBeenCalledTimes(1);
    expect(sdk.capture.mock.calls.map(([, props]) => props.$current_url)).toEqual(
      ["/embalses", ...paths].map((path) => origin + path),
    );
    expect(sdk.init.mock.calls[0][1]).toMatchObject({ capture_pageview: false, person_profiles: "never", cookieless_mode: "always", disable_session_recording: true });
  });

  it.each(["http://localhost:5173/embalses", "https://preview.pages.dev/embalses"])("does not count %s", async (url) => {
    vi.stubGlobal("location", new URL(url));
    const { startAnalytics, trackPageview } = await import("./analytics");
    startAnalytics();
    trackPageview();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it.each([
    ["webdriver", { webdriver: true, userAgent: "Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36" }],
    ["headless Chrome", { webdriver: false, userAgent: "Mozilla/5.0 HeadlessChrome/140.0.0.0 Safari/537.36" }],
    ["Lighthouse", { webdriver: false, userAgent: "Mozilla/5.0 Chrome/140.0.0.0 Safari/537.36 Chrome-Lighthouse" }],
  ])("does not count automated browsers (%s)", async (_, navigator) => {
    vi.stubGlobal("navigator", navigator);
    const { startAnalytics, trackPageview } = await import("./analytics");
    startAnalytics();
    trackPageview();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it("enriches events with only the country from the trace", async () => {
    const { startAnalytics } = await import("./analytics");
    startAnalytics();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalled());
    const beforeSend = sdk.init.mock.calls[0][1].before_send;
    await vi.waitFor(() => expect(beforeSend({ properties: {} })).toEqual({ properties: { $geoip_country_code: "ES" } }));
  });

  it("still captures visits if country lookup fails", async () => {
    vi.mocked(fetch).mockRejectedValue(new Error("Offline"));
    const { startAnalytics } = await import("./analytics");
    startAnalytics();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(1));
  });

  it("does not break the site if SDK initialization fails", async () => {
    sdk.init.mockImplementationOnce(() => { throw new Error("Blocked"); });
    const { startAnalytics, track, trackError } = await import("./analytics");
    expect(() => startAnalytics()).not.toThrow();
    track("test");
    trackError(new Error("test"));
    await vi.waitFor(() => expect(sdk.init).toHaveBeenCalled());
    expect(sdk.capture).not.toHaveBeenCalled();
  });
});
