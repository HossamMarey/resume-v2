import { withRange } from "./range"

const bytes = Uint8Array.from({ length: 100 }, (_, i) => i)

// Like the real asset binding, this does not send a content-length.
function asset(): Response {
  return new Response(bytes, {
    headers: { "content-type": "video/mp4", etag: '"v1"' },
  })
}

function get(headers: Record<string, string> = {}): Promise<Response> {
  return withRange(new Request("http://localhost/a.mp4", { headers }), asset())
}

async function read(res: Response): Promise<number[]> {
  return [...new Uint8Array(await res.arrayBuffer())]
}

describe("withRange", () => {
  it.each([
    ["bytes=0-1", 0, 1],
    ["bytes=5-9", 5, 9],
    ["bytes=7-59", 7, 59],
    ["bytes=50-", 50, 99],
    ["bytes=90-500", 90, 99],
    ["bytes=-10", 90, 99],
    ["bytes=99-99", 99, 99],
  ])(
    "answers %s with 206 and exactly those bytes",
    async (range, start, end) => {
      const res = await get({ range })
      expect(res.status).toBe(206)
      expect(res.headers.get("content-range")).toBe(`bytes ${start}-${end}/100`)
      expect(res.headers.get("content-type")).toBe("video/mp4")
      expect(await read(res)).toEqual([...bytes.slice(start, end + 1)])
    }
  )

  it("answers 416 past the end of the file", async () => {
    const res = await get({ range: "bytes=100-" })
    expect(res.status).toBe(416)
    expect(res.headers.get("content-range")).toBe("bytes */100")
  })

  it.each([
    {},
    { range: "bytes=9-5" },
    { range: "bytes=0-1,5-6" },
    { range: "bytes=0-1", "if-range": '"old"' },
  ])("sends the whole file for %o", async (headers) => {
    const res = await get(headers as Record<string, string>)
    expect(res.status).toBe(200)
    expect(res.headers.get("accept-ranges")).toBe("bytes")
    expect(await read(res)).toHaveLength(100)
  })

  it("leaves other statuses alone", async () => {
    const notFound = new Response("no", { status: 404 })
    const request = new Request("http://localhost/a.mp4", {
      headers: { range: "bytes=0-1" },
    })
    expect(await withRange(request, notFound)).toBe(notFound)
  })
})
