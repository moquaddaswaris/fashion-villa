import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "StitchVilla — Fashion Villa Tailoring",
    short_name: "StitchVilla",
    description: "Tailoring management system & atelier portal for Fashion Villa",
    start_url: "/app",
    display: "standalone",
    background_color: "#FAF7F2",
    theme_color: "#1F1B18",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
