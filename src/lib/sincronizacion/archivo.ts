import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { normalizarAprobadas } from "#lib/plan/progreso.js";

export const FORMATO_ARCHIVO = 1;

export type ArchivoProgreso = {
  formato: typeof FORMATO_ARCHIVO;
  modificado: string | null;
  materias: MateriaAprobada[];
};

export const escribirArchivo = (
  materias: readonly MateriaAprobada[],
  modificado: string | null,
): string => JSON.stringify({ formato: FORMATO_ARCHIVO, modificado, materias });

export type ProblemaArchivo = "formato-nuevo" | "archivo-ilegible";

export type LecturaArchivo = { archivo: ArchivoProgreso } | { problema: ProblemaArchivo };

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
