import type { MateriaAprobada } from "./calificacion.js";
import { esAnioElectivas, esElectiva, MATERIAS, PLAN } from "./index.js";

/** Solo hace falta aprobar 2 electivas para recibirse. */
export const ELECTIVAS_REQUERIDAS = 2;

const CODIGOS_ELECTIVAS = new Set(MATERIAS.filter(esElectiva).map(({ codigo }) => codigo));
export const TOTAL_OBLIGATORIAS = MATERIAS.length - CODIGOS_ELECTIVAS.size;
export const TOTAL_MATERIAS = TOTAL_OBLIGATORIAS + ELECTIVAS_REQUERIDAS;

export type Progreso = {
  obligatoriasAprobadas: number;
  /** Acotado a ELECTIVAS_REQUERIDAS: las electivas extra no suman. */
  electivasAprobadas: number;
  aprobadas: number;
  /** 0–100, sin redondear. */
  porcentaje: number;
  completa: boolean;
};

export function calcularProgreso(aprobadas: readonly MateriaAprobada[]): Progreso {
  const electivas = aprobadas.filter(({ codigo }) => CODIGOS_ELECTIVAS.has(codigo)).length;
  const obligatoriasAprobadas = aprobadas.length - electivas;
  const electivasAprobadas = Math.min(electivas, ELECTIVAS_REQUERIDAS);
  const total = obligatoriasAprobadas + electivasAprobadas;
  return {
    obligatoriasAprobadas,
    electivasAprobadas,
    aprobadas: total,
    porcentaje: (total / TOTAL_MATERIAS) * 100,
    completa: total >= TOTAL_MATERIAS,
  };
}

/**
 * Índice del año "actual" de cursada: el primero con alguna obligatoria sin aprobar.
 * Con la carrera completa devuelve la última columna (electivas).
 */
export function indiceAnioActual(aprobadas: readonly MateriaAprobada[]): number {
  const codigos = new Set(aprobadas.map(({ codigo }) => codigo));
  const indice = PLAN.anios.findIndex(
    (anio) => !esAnioElectivas(anio) && anio.materias.some(({ codigo }) => !codigos.has(codigo)),
  );
  return indice === -1 ? PLAN.anios.length - 1 : indice;
}
