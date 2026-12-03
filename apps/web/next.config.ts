import type { NextConfig } from "next";

// Browser only ever talks to ONE origin (this Next.js server) — API calls
// are proxied server-side to the backend. Same reasoning as restaurant-crm-pos:
// this keeps the session cookie first-party, avoiding the cross-origin
// cookie fragility that broke that app's very first version. NOTE: Next
// bakes the rewrite destination at build time, so in Docker this must come
// from a build ARG, not a runtime env var (see restaurant-crm-pos memory).
const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:4001";

// Next 16 blocks dev-only resources (HMR client, /_next/static chunks in dev)
// for Host headers it does not know. Local dev is fine because localhost is
// implicitly allowed, but any proxied/remote preview host (Arena/E2B,
// Codespaces, a phone on the LAN) would silently get a blank page: the HTML
// renders, every JS chunk 403s. Merge the extra hosts from env so each
// environment can name its own without editing code.
const defaultDevOrigins = [".e2b.app", "**.e2b.app"];
const allowedDevOrigins = [
  ...defaultDevOrigins,
  ...(process.env.ALLOWED_DEV_ORIGINS ?? "").split(","),
]
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins,
  // socket.io's endpoint is literally "/socket.io/" — the backend 404s on the
  // slash-less form, so Next must not redirect it.
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
      // Realtime push (socket.io) goes through the same origin too: in
      // production only this web server is reachable, never the backend's
      // own port. socket.io starts with long-polling, which proxies fine.
      // Literal first: an empty :path* would drop the trailing slash.
      { source: "/socket.io/", destination: `${BACKEND_URL}/socket.io/` },
      { source: "/socket.io/:path+", destination: `${BACKEND_URL}/socket.io/:path+` },
    ];
  },
};

export default nextConfig;
