import type { MetadataRoute } from "next";

/** Lets the panel be added to the phone's home screen and open full screen. */
const manifest = (): MetadataRoute.Manifest => ({
  name: "Stüdyo",
  short_name: "Stüdyo",
  description: "Reels ve dizi stüdyosu yönetim paneli",
  start_url: "/",
  display: "standalone",
  background_color: "#05070d",
  theme_color: "#05070d",
  lang: "tr",
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
  ],
});
export default manifest;
