import { appName, studentCourse } from "@/lib/mode";
import type { MetadataRoute } from "next";

// Makes the app installable from Chrome ("Add to home screen").
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: appName(),
    short_name: appName(),
    description: "דפי סיכום ומבחנים לכל קורס",
    lang: "he",
    dir: "rtl",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: studentCourse() ? "#f7f5fc" : "#f5f6f9",
    theme_color: studentCourse() ? "#4a2fa3" : "#1f3a5f",
    // The student app's icon is Fourier, the mascot (src/components/Fourier.tsx, rendered to PNG).
    icons: studentCourse()
      ? [
          { src: "/icons/fourier-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/fourier-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/fourier-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ]
      : [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
  };
}
