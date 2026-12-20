import type { ConFetch } from "./sesion.js";

export type FotoGuardada = { url: string; datos: string };

export type AlmacenamientoFoto = {
  leer(): unknown;
  guardar(foto: FotoGuardada): void;
  borrar(): void;
};

export type FotoDeCuenta = {
  mostrar(url: string | null): string | null;
  actualizar(url: string | null): Promise<void>;
  olvidar(): void;
};

// localStorage suele tener unos 5 MB para todo el sitio.
const MAXIMO_BYTES = 200_000;

export function normalizarFotoGuardada(valor: unknown): FotoGuardada | null {
  if (typeof valor !== "object" || valor === null) return null;
  const { url, datos } = valor as Record<string, unknown>;
  if (typeof url !== "string" || typeof datos !== "string") return null;
  if (!datos.startsWith("data:image/")) return null;
  return { url, datos };
}

function aBase64(bytes: Uint8Array) {
  let binario = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

export async function descargarFoto(url: string, { fetch }: ConFetch): Promise<string | null> {
  try {
    const respuesta = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" });
    const tipo = respuesta.headers.get("Content-Type")?.split(";")[0]?.trim() ?? "";
    if (!respuesta.ok || !tipo.startsWith("image/")) return null;
    const bytes = new Uint8Array(await respuesta.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAXIMO_BYTES) return null;
    return `data:${tipo};base64,${aBase64(bytes)}`;
  } catch {
    return null;
  }
}

export function crearFotoDeCuenta({
  fetch,
  almacenamiento,
  alCambiar,
}: ConFetch & { almacenamiento: AlmacenamientoFoto; alCambiar: () => void }): FotoDeCuenta {
  let guardada = normalizarFotoGuardada(almacenamiento.leer());
  let descargando: string | null = null;

  return {
    mostrar(url) {
      if (!url) return null;
      return guardada?.url === url ? guardada.datos : url;
    },

    async actualizar(url) {
      if (!url || guardada?.url === url || descargando === url) return;
      descargando = url;
      const datos = await descargarFoto(url, { fetch });
      if (descargando !== url) return;
      descargando = null;
      if (datos === null) return;
      guardada = { url, datos };
      almacenamiento.guardar(guardada);
      alCambiar();
    },

    olvidar() {
      descargando = null;
      if (guardada === null) return;
      guardada = null;
      almacenamiento.borrar();
      alCambiar();
    },
  };
}
