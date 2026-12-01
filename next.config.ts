import type { NextConfig } from "next";

const isGithubPages = process.env.GITHUB_PAGES === "true";
const repoBasePath = process.env.PAGES_BASE_PATH ?? "/VoxoraTTS";

const nextConfig: NextConfig = isGithubPages
  ? {
      output: "export",
      basePath: repoBasePath,
      trailingSlash: true,
      images: {
        unoptimized: true,
      },
    }
  : {
      serverExternalPackages: ["@google-cloud/text-to-speech"],
      images: {
        remotePatterns: [
          {
            protocol: "https",
            hostname: "lh3.googleusercontent.com",
          },
          {
            protocol: "https",
            hostname: "*.googleusercontent.com",
          },
        ],
      },
    };

export default nextConfig;
