import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      injectRegister: "auto",
      registerType: "autoUpdate",
      includeAssets: ["agrobridge-apple-touch-icon.png"],
      manifest: {
        name: "AgroBridge",
        short_name: "AgroBridge",
        description:
          "Discover local produce, compare farmer prices, and build better food supply connections with AgroBridge.",
        theme_color: "#164b35",
        background_color: "#DDE9D9",
        display: "standalone",
        start_url: "/",
        scope: "/",
        icons: [
          {
            src: "/agrobridge-icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/agrobridge-icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/agrobridge-icon-maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,svg}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [
          /^\/(auth|rest|storage|functions)\/v1\//,
        ],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
