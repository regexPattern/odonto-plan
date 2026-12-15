import type { MateriaAprobada } from "./calificacion.js";
import { esAnioElectivas, esElectiva, MATERIAS, PLAN, type Plan } from "./index.js";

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
 * Índice del año actual: el primer año no superado. Un año queda superado cuando están
 * aprobadas todas sus obligatorias que son correlativas de alguna materia del año siguiente.
 * Si están todos superados, es el último año (las electivas no son un año).
 */
export function indiceAnioActual(aprobadas: readonly MateriaAprobada[], plan: Plan = PLAN): number {
  const codigos = new Set(aprobadas.map(({ codigo }) => codigo));
  const anios = plan.anios.filter((anio) => !esAnioElectivas(anio));
  const indice = anios.findIndex((anio, i) => {
    const siguiente = anios[i + 1];
    if (!siguiente) return true;
    const bloqueantes = new Set(
      siguiente.materias.flatMap(({ codigo }) => plan.correlatividades[codigo] ?? []),
    );
    return anio.materias.some(({ codigo }) => bloqueantes.has(codigo) && !codigos.has(codigo));
  });
  return plan.anios.indexOf(anios[indice]);
}
