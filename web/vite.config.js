import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/**
 * Configuración de Vite para Windows y entorno de desarrollo.
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Piensa en Vite como Maven/Gradle + servidor Tomcat ligero integrado para React.
 * - El bloque "proxy" redirige cualquier petición a "/api" o "/_" hacia el
 *   servidor PocketBase local (http://127.0.0.1:8090), evitando problemas de CORS
 *   y permitiendo suscripciones en tiempo real (SSE) transparentes.
 */
export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    allowedHosts: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8090",
        changeOrigin: true,
      },
      "/_": {
        target: "http://127.0.0.1:8090",
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
    allowedHosts: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8090",
        changeOrigin: true,
      },
      "/_": {
        target: "http://127.0.0.1:8090",
        changeOrigin: true,
      },
    },
  },
});
