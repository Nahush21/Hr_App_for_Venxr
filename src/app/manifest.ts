import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Venxr People",
    short_name: "Venxr People",
    description: "Attendance, leave, WFH and people at Venxr",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F9FD",
    theme_color: "#050545",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
