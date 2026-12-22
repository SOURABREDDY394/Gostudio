import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Artifact media is served from fal's CDN; plain <img>/<video> tags are used
  // in the thread, so no next/image remote config is required for V1.
};

export default nextConfig;
