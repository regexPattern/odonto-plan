// Cliente HTTP de la API de Google Drive v3 para el único archivo de progreso, en la carpeta oculta
// de la app (`appDataFolder`, scope `drive.appdata`). El navegador habla directo con Google Drive
// con el access token; el Worker nunca ve el progreso (ver ADR 0002). Sin tests automatizados: se
// verifica a mano.

import { ErrorRemoto, type Remoto } from "./motor.js";
import type { ConFetch } from "./sesion.js";

const NOMBRE_ARCHIVO = "progreso.json";
const API = "https://www.googleapis.com/drive/v3/files";
const SUBIDA = "https://www.googleapis.com/upload/drive/v3/files";

export function crearRemotoDrive({ fetch }: ConFetch): Remoto {
  /** El id del archivo, una vez encontrado o creado. */
  let id: string | null = null;

  async function pedir(token: string, url: string, init: RequestInit = {}): Promise<Response> {
    let respuesta: Response;
    try {
      respuesta = await fetch(url, {
        ...init,
        headers: { ...init.headers, Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
    } catch {
      throw new ErrorRemoto("sin-conexion");
    }
    if (respuesta.status === 401) throw new ErrorRemoto("no-autorizado");
    return respuesta;
  }

  async function json<T>(respuesta: Response): Promise<T> {
    // 403 por cuota, 429 y 5xx son pasajeros: se reintenta como sin conexión.
    if (!respuesta.ok) throw new ErrorRemoto("sin-conexion");
    try {
      return (await respuesta.json()) as T;
    } catch {
      throw new ErrorRemoto("sin-conexion");
    }
  }

  /** El archivo de progreso, o `null`. Si dos dispositivos lo crearon a la vez, vale el más viejo. */
  async function buscar(token: string): Promise<{ id: string; version: string } | null> {
    const parametros = new URLSearchParams({
      spaces: "appDataFolder",
      q: `name = '${NOMBRE_ARCHIVO}' and trashed = false`,
      fields: "files(id,version)",
      orderBy: "createdTime",
      pageSize: "1",
    });
    const { files } = await json<{ files?: { id: string; version: string }[] }>(
      await pedir(token, `${API}?${parametros}`),
    );
    return files?.[0] ?? null;
  }

  return {
    async leer(token) {
      const archivo = await buscar(token);
      id = archivo?.id ?? null;
      if (archivo === null) return null;
      return {
        version: archivo.version,
        async bajarContenido() {
          const respuesta = await pedir(token, `${API}/${archivo.id}?alt=media`);
          // Borrado entre las dos llamadas: como si no hubiera archivo.
          if (respuesta.status === 404) {
            id = null;
            return null;
          }
          if (!respuesta.ok) throw new ErrorRemoto("sin-conexion");
          try {
            return await respuesta.text();
          } catch {
            throw new ErrorRemoto("sin-conexion");
          }
        },
      };
    },

    async escribir(token, contenido) {
      if (id !== null) {
        const respuesta = await pedir(token, `${SUBIDA}/${id}?uploadType=media&fields=id,version`, {
          method: "PATCH",
          // Que la subida termine aunque se cierre o se congele la pestaña (el archivo es chico,
          // muy por debajo del límite de 64 KiB de `keepalive`).
          keepalive: true,
          headers: { "Content-Type": "application/json; charset=UTF-8" },
          body: contenido,
        });
        // El estudiante borró los datos de la app desde Google Drive: se crea de nuevo.
        if (respuesta.status !== 404) return (await json<{ version: string }>(respuesta)).version;
        id = null;
      }

      const limite = `odonto-plan-${crypto.randomUUID()}`;
      const metadatos = {
        name: NOMBRE_ARCHIVO,
        parents: ["appDataFolder"],
        mimeType: "application/json",
      };
      const cuerpo = [
        `--${limite}`,
        "Content-Type: application/json; charset=UTF-8",
        "",
        JSON.stringify(metadatos),
        `--${limite}`,
        "Content-Type: application/json; charset=UTF-8",
        "",
        contenido,
        `--${limite}--`,
      ].join("\r\n");
      const creado = await json<{ id: string; version: string }>(
        await pedir(token, `${SUBIDA}?uploadType=multipart&fields=id,version`, {
          method: "POST",
          keepalive: true,
          headers: { "Content-Type": `multipart/related; boundary=${limite}` },
          body: cuerpo,
        }),
      );
      id = creado.id;
      return creado.version;
    },
  };
}
