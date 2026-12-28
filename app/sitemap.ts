import type { MetadataRoute } from "next";

const BASE = "https://jadecircuit.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...["/privacy/", "/privacy/sobre/", "/privacy/mongi/android/", "/privacy/mongi/harmonyos/", "/privacy/mongi/", "/privacy/mongi/ios/", "/privacy/nordickeys/", "/privacy/nordickeys/zh/", "/privacy/quizready/", "/privacy/swiftrates/"].map((path) => ({ url: BASE + path, priority: 0.5 })),
    ...["/quizready/", "/mongi/", "/mongi/zh/", "/sobre/", "/sobre/zh/", "/swiftrates/", "/swiftrates/zh/", "/nordickeys/", "/nordickeys/sv/", "/nordickeys/zh/"].map((path) => ({
      url: BASE + path, priority: 0.8,
    })),
    { url: `${BASE}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${BASE}/harmonyos-app-development/`, changeFrequency: "monthly", priority: 0.9 },
    {
      url: `${BASE}/guides/does-your-company-need-a-harmonyos-app/`,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];
}
