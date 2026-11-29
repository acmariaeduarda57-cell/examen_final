import PocketBase from "pocketbase";

/**
 * ============================================================================
 * CLIENTE OFICIAL DE POCKETBASE PARA JAVASCRIPT — AGROACOPIO WEB
 * Archivo: web\src\services\pb.js
 * ============================================================================
 *
 * EXPLICACIÓN PARA PROGRAMADORES JAVA:
 * - Esta instancia "pb" funciona como un Singleton DAO / HttpClient conectado
 *   al servidor central PocketBase.
 * - Cuando ejecutas "npm run dev" en Windows (http://localhost:5173), Vite
 *   redirige automáticamente "/api" hacia "http://127.0.0.1:8090/api".
 *   Si en algún momento abres un compilado estático fuera de Vite, también
 *   puedes definir VITE_PB_URL=http://127.0.0.1:8090.
 */

function resolverUrlServidor() {
  if (import.meta.env.VITE_PB_URL) {
    return import.meta.env.VITE_PB_URL;
  }
  if (typeof window !== "undefined") {
    const { hostname, port, origin } = window.location;
    // Si corre bajo Vite dev (5173) o Vite preview (4173) o túnel remoto,
    // usamos el propio origin para aprovechar el proxy "/api" -> 127.0.0.1:8090.
    if (
      (hostname === "localhost" || hostname === "127.0.0.1") &&
      port !== "5173" &&
      port !== "4173"
    ) {
      return "http://127.0.0.1:8090";
    }
    return origin;
  }
  return "http://127.0.0.1:8090";
}

export const pb = new PocketBase(resolverUrlServidor());

// Desactivar autoCancellation para que varias lecturas en paralelo
// (equivalente a varios CompletableFuture.allOf en Java) no se cancelen entre sí.
pb.autoCancellation(false);

/**
 * Construye la URL pública de una foto guardada en un lote.
 */
export function obtenerUrlFoto(registroLote, nombreArchivo) {
  if (!registroLote || !nombreArchivo) return "";
  return pb.files.getURL(registroLote, nombreArchivo);
}

/**
 * Extrae el mensaje legible de una excepción ClientResponseError de PocketBase.
 */
export function extraerMensajeError(err) {
  if (!err) return "Error desconocido al comunicarse con el servidor.";
  if (err.response && typeof err.response.message === "string" && err.response.message) {
    // Si además viene detalle por campo en err.response.data, concatenarlo
    const data = err.response.data;
    if (data && typeof data === "object") {
      const detalles = Object.entries(data)
        .map(([campo, info]) => `${campo}: ${info?.message || ""}`)
        .filter((s) => !s.endsWith(": "))
        .join("; ");
      if (detalles) {
        return `${err.response.message} (${detalles})`;
      }
    }
    return err.response.message;
  }
  return err.message || String(err);
}
