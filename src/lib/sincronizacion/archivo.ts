// Archivo JSON de progreso guardado en la carpeta oculta de la app en Google Drive
// (`appDataFolder`). Identifica las materias por su código, nunca por su posición en el plan
// (a diferencia del código de sincronización; ver ADR 0001).

import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { normalizarAprobadas } from "#lib/plan/progreso.js";

/**
 * Versión del formato del archivo en Google Drive. No confundir con la `version` que le asigna
 * Google Drive.
 */
export const FORMATO_ARCHIVO = 1;

export type ArchivoProgreso = {
  formato: typeof FORMATO_ARCHIVO;
  /** Cuándo cambió el progreso (ISO 8601), no cuándo se subió. */
  modificado: string | null;
  materias: MateriaAprobada[];
};

export const escribirArchivo = (
  materias: readonly MateriaAprobada[],
  modificado: string | null,
): string => JSON.stringify({ formato: FORMATO_ARCHIVO, modificado, materias });

/** Por qué no se pudo leer un archivo de Google Drive que existe. */
export type ProblemaArchivo =
  /** De una versión más nueva de la app: no se interpreta ni se pisa nunca. */
  | "formato-nuevo"
  /** No es un archivo de progreso válido (dañado o editado a mano). */
  | "archivo-ilegible";

export type LecturaArchivo = { archivo: ArchivoProgreso } | { problema: ProblemaArchivo };

/**
 * Lee el contenido del archivo. Descarta las materias desconocidas y las calificaciones inválidas
 * con la misma validación que usa el progreso local.
 */
export function leerArchivo(contenido: string): LecturaArchivo {
  const ilegible = { problema: "archivo-ilegible" } as const;
  let datos: unknown;
  try {
    datos = JSON.parse(contenido);
  } catch {
    return ilegible;
  }
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) return ilegible;
  const { formato, modificado, materias } = datos as Record<string, unknown>;
  if (typeof formato !== "number" || !Number.isInteger(formato) || formato < 1) return ilegible;
  if (formato > FORMATO_ARCHIVO) return { problema: "formato-nuevo" };
  if (!Array.isArray(materias)) return ilegible;
  return {
    archivo: {
      formato: FORMATO_ARCHIVO,
      modificado:
        typeof modificado === "string" && !Number.isNaN(Date.parse(modificado)) ? modificado : null,
      materias: normalizarAprobadas(materias),
    },
  };
}
