import { esCalificacion, type MateriaAprobada } from "./calificacion.js";
import { esAnioElectivas, esElectiva, MATERIAS, materiaDe, PLAN, type Plan } from "./index.js";

export const ELECTIVAS_REQUERIDAS = 2;

const CODIGOS_ELECTIVAS = new Set(MATERIAS.filter(esElectiva).map(({ codigo }) => codigo));
export const TOTAL_OBLIGATORIAS = MATERIAS.length - CODIGOS_ELECTIVAS.size;
export const TOTAL_MATERIAS = TOTAL_OBLIGATORIAS + ELECTIVAS_REQUERIDAS;

export type Progreso = {
  obligatoriasAprobadas: number;
  electivasAprobadas: number;
  aprobadas: number;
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

export type EstadoMateria = "aprobada" | "desbloqueada" | "bloqueada";

export function estadoMateria(
  codigo: string,
  codigosAprobados: ReadonlySet<string>,
  correlatividades: Plan["correlatividades"] = PLAN.correlatividades,
): EstadoMateria {
  if (codigosAprobados.has(codigo)) return "aprobada";
  const correlativas = correlatividades[codigo] ?? [];
  return correlativas.every((c) => codigosAprobados.has(c)) ? "desbloqueada" : "bloqueada";
}

export function normalizarAprobadas(datos: unknown): MateriaAprobada[] {
  if (!Array.isArray(datos)) return [];
  const calificaciones = new Map<string, number>();
  for (const dato of datos) {
    if (typeof dato !== "object" || dato === null) continue;
    const { codigo, calificacion } = dato as Record<string, unknown>;
    if (typeof codigo === "string" && materiaDe(codigo) && esCalificacion(calificacion)) {
      calificaciones.set(codigo, calificacion);
    }
  }
  return [...calificaciones].map(([codigo, calificacion]) => ({ codigo, calificacion }));
}
