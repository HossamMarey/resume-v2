import { POST as contact } from "./contact"
import { withRange } from "./range"

/**
 * The site is a static export served straight from Cloudflare's asset storage.
 * This Worker only runs for /api/* and /videos/* (see run_worker_first in
 * wrangler.jsonc), so page views never count against the daily Worker request limit.
 */
type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const path = new URL(request.url).pathname.replace(/\/$/, "")
    if (path !== "/api/contact") {
      return withRange(request, await env.ASSETS.fetch(request))
    }
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } })
    }
    return contact(request)
  },
}

export default worker
