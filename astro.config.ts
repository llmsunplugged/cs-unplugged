import { defineConfig, fontProviders } from "astro/config";
import universityTheme from "astro-theme-university";
import { remarkHeadingOrder } from "./src/lib/remark-heading-order";
import { remarkScratch } from "./src/lib/remark-scratch";

export default defineConfig({
  site: process.env.SITE_URL ?? "https://www.csunplugged.org",
  // Every route keeps the URL it had on the Django site, trailing slash
  // included, so links from curricula keep working without a redirect.
  trailingSlash: "always",
  compressHTML: true,
  i18n: {
    locales: ["en", "de", "es", "fr", "mi", "zh-hans"],
    defaultLocale: "en",
    routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false },
  },
  fonts: [
    {
      name: "CS Unplugged Headings",
      cssVariable: "--font-csu-headings",
      provider: fontProviders.local(),
      options: {
        variants: [
          { src: ["./src/assets/fonts/CSUnplugged-Headings.otf"], weight: "400", style: "normal" },
        ],
      },
      fallbacks: ["cursive"],
    },
  ],
  integrations: [
    universityTheme({
      name: "CS Unplugged",
      brandCss: "/src/styles/brand.css",
      preloadFonts: ["--font-public-sans", "--font-csu-headings"],
      extraRemarkPlugins: [remarkScratch, remarkHeadingOrder],
    }),
  ],
});
