import { createLoader } from "./data";
import { createWorker } from "./http";
import { warmUp } from "./server";
import { WEB } from "./tools";

/** How long Cloudflare keeps each file, in seconds. */
const EDGE_TTL = 300;

warmUp();

// Only the Worker is exported from here: Cloudflare takes any other export for a handler.
export default createWorker((env) =>
  createLoader((path, signal) => {
    // `cf` is of Cloudflare: its network keeps the file and the web isn't asked each time.
    const init: RequestInit & { cf: object } = { signal, cf: { cacheEverything: true, cacheTtl: EDGE_TTL } };
    return env.LOCAL_DATA ? env.LOCAL_DATA.fetch(`http://local${path}`, { signal }) : fetch(WEB + path, init);
  }),
);
