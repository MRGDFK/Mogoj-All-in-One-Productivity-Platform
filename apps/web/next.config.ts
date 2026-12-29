import type { NextConfig } from "next";
import { sentryWebpackPlugin } from "@sentry/webpack-plugin";

const nextConfig: NextConfig = {
  transpilePackages: ["@mogoj/shared"],
  // The floating "N" dev badge sat on top of the sidebar footer
  devIndicators: false,
  // Stable APK link for the landing page. Every GitHub release must attach the build as exactly "mogoj.apk".
  async redirects() {
    return [
      {
        source: "/download/android",
        destination: "https://github.com/MRGDFK/Mogoj-All-in-One-Productivity-Platform/releases/latest/download/mogoj.apk",
        permanent: false,
      },
    ];
  },
  // Proxy the API through the web origin so auth cookies stay first-party.
  async rewrites() {
    const origin = process.env.API_ORIGIN;
    return origin ? [{ source: "/api/v1/:path*", destination: `${origin}/api/v1/:path*` }] : [];
  },
};

// Uploads source maps to Sentry so crash reports show real file names. Vercel only: needs all three variables.
const { SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT } = process.env;
if (SENTRY_AUTH_TOKEN && SENTRY_ORG && SENTRY_PROJECT) {
  nextConfig.webpack = (config, { isServer, dev }) => {
    if (isServer || dev) return config;
    config.devtool = "hidden-source-map"; // Next turns browser source maps off
    config.plugins.push(
      sentryWebpackPlugin({
        authToken: SENTRY_AUTH_TOKEN,
        org: SENTRY_ORG,
        project: SENTRY_PROJECT,
        telemetry: false,
        sourcemaps: { delete: true }, // never served to visitors
        errorHandler: (err) => console.warn("Source maps weren't uploaded to Sentry:", err.message),
      }),
    );
    return config;
  };
}

export default nextConfig;
