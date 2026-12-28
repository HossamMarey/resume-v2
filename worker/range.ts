/**
 * Workers static assets ignore the Range header and always answer 200 with the
 * whole file. Safari refuses to play a video without a 206, and no browser can
 * seek past what it has buffered, so the Worker cuts the range itself.
 */
export function parseRange(
  header: string,
  size: number
): { start: number; end: number } | "unsatisfiable" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (!match[1] && !match[2])) return null

  const [, first, last] = match
  if (!first) {
    const suffix = Number(last)
    if (suffix === 0) return "unsatisfiable"
    return { start: Math.max(size - suffix, 0), end: size - 1 }
  }

  const start = Number(first)
  const end = last ? Math.min(Number(last), size - 1) : size - 1
  if (last && Number(last) < start) return null
  if (start >= size) return "unsatisfiable"
  return { start, end }
}

/**
 * Reads the whole file when a range is asked for: the asset binding does not
 * say how big it is, and assets are capped at 25 MiB anyway.
 */
export async function withRange(
  request: Request,
  response: Response
): Promise<Response> {
  if (response.status !== 200) return response

  const headers = new Headers(response.headers)
  headers.set("Accept-Ranges", "bytes")

  const header = request.headers.get("range")
  const ifRange = request.headers.get("if-range")
  const isStale = ifRange !== null && ifRange !== response.headers.get("etag")
  if (request.method !== "GET" || !header || isStale) {
    return new Response(response.body, { status: 200, headers })
  }

  const file = await response.arrayBuffer()
  const size = file.byteLength
  const range = parseRange(header, size)
  if (!range) return new Response(file, { status: 200, headers })

  headers.delete("Content-Length")
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }

  const { start, end } = range
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`)
  return new Response(new Uint8Array(file, start, end - start + 1), {
    status: 206,
    headers,
  })
}
