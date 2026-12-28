import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { sourcemap: false, target: ["es2019", "chrome61"] },
  // `vite preview` serves the production build in the container behind the ingress.
  preview: { allowedHosts: true },
});
