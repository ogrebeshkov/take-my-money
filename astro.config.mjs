// @ts-check
import { defineConfig } from 'astro/config';
import wix from "@wix/astro";
import wixPages from "@wix/astro-pages";

import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import cloudProviderFetchAdapter from "@wix/cloud-provider-fetch-adapter";
const isBuild = process.env.NODE_ENV == "production";

// https://astro.build/config
export default defineConfig({
  // robots: false — we serve our own /robots.txt (src/pages/robots.txt.ts)
  // instead of the integration's proxy of the Wix-platform file.
  integrations: [wix({ robots: false }), wixPages(), react()],
  security: { checkOrigin: false },
  vite: { plugins: [tailwindcss()] },
  ...(isBuild && { adapter: cloudProviderFetchAdapter({}) }),

  image: {
    domains: ["static.wixstatic.com"],
  },

  output: "server",
});