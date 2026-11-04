import type { NextConfig } from "next";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

const config: NextConfig = {
  transpilePackages: ["@harmony/domain"],
  // The browser only talks to this origin: the session cookie stays first-party, no CORS.
  rewrites: async () => [{ source: "/api/:path*", destination: `${API_URL}/:path*` }],
};

export default config;
