import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Comeback Queen Coach",
    short_name: "Comeback Queen",
    description: "Your Comeback Queen coach, trained by Andrea Page.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fbeef3",
    theme_color: "#d9598a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
