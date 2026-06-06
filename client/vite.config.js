import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function readBackendDevPort(rootDir) {
  const backendEnvPath = path.join(rootDir, "..", "backend", ".env");
  try {
    if (!fs.existsSync(backendEnvPath)) return null;
    const txt = fs.readFileSync(backendEnvPath, "utf8");
    const m = txt.match(/^\s*PORT\s*=\s*(\S+)\s*$/m);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target:
          process.env.VITE_PROXY_TARGET ||
          `http://127.0.0.1:${readBackendDevPort(__dirname) ?? 5000}`,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
