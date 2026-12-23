import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Keep existing webhook endpoints, app verification and push workers available.
    return ["biz-connect-two.vercel.app", "www.bizconnect.team"].map(host => ({
      source: "/:path((?!api/|_next/|\\.well-known/|sw\\.js$|connect-192\\.png$|bc-notification\\.png$).*)",
      has: [{ type: "host" as const, value: host.replaceAll(".", "\\.") }],
      destination: "https://bizconnect.team/:path",
      permanent: false,
    }));
  },
  experimental: {
    serverMinification: true,
    serverActions: {
      bodySizeLimit: '55mb',
    },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "opctvhzbzdwxzwcihhkq.supabase.co",
      },
    ],
  },
};

export default nextConfig;
