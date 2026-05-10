/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Phase Pages: static export to GitHub Pages under /memory-cycle-app.
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  assetPrefix: process.env.NEXT_PUBLIC_BASE_PATH
    ? `${process.env.NEXT_PUBLIC_BASE_PATH}/`
    : undefined,
  images: { unoptimized: true },
  trailingSlash: true,
  webpack: (config, { isServer }) => {
    // Phase N7: pptxgenjs imports node:https for its image-fetch path. We
    // never use that in-browser; alias to false so webpack stops trying to
    // bundle node-builtins for client bundle.
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        https: false,
        http: false,
        fs: false,
        path: false,
      };
      // Webpack 5 doesn't auto-strip 'node:' prefix imports. Alias to false
      // so the client bundle skips node-only paths inside pptxgenjs.
      config.resolve.alias = {
        ...config.resolve.alias,
        "node:https": false,
        "node:http": false,
        "node:fs": false,
        "node:path": false,
      };
    }
    return config;
  },
};

export default nextConfig;
