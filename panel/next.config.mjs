/** @type {import('next').NextConfig} */
const config = {
  poweredByHeader: false,
  // A narration recording is uploaded through a server action. One minute of
  // MP3 is about 1 MB; Vercel itself refuses request bodies over 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  // Keep the panel out of search engines and other sites' frames.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};
export default config;
