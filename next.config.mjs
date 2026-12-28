const isDev = process.env.NODE_ENV === "development"

/**
 * Production is a static export served by Cloudflare. Its response headers
 * (including the CSP) live in public/_headers, and the contact endpoint lives
 * in worker/. Keep the CSP below in step with public/_headers.
 */
const devCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "img-src 'self' data: https:",
  "media-src 'self' https: blob:",
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "connect-src 'self' ws:",
].join("; ")

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  ...(isDev
    ? {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [{ key: "Content-Security-Policy", value: devCsp }],
            },
          ]
        },
        // `yarn dev:api` serves the contact endpoint on 8787.
        async rewrites() {
          return [
            {
              source: "/api/:path*",
              destination: "http://127.0.0.1:8787/api/:path*",
            },
          ]
        },
      }
    : { output: "export" }),
}

export default nextConfig
