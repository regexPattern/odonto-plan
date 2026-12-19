import { PLAN } from "./index.js";

export const CALIFICACION_MINIMA = 4;
export const CALIFICACION_MAXIMA = 10;

export type MateriaAprobada = {
  codigo: string;
  calificacion: number;
};

export const esCalificacion = (calificacion: unknown): calificacion is number =>
  typeof calificacion === "number" &&
  Number.isInteger(calificacion) &&
  calificacion >= CALIFICACION_MINIMA &&
  calificacion <= CALIFICACION_MAXIMA;

export function validarCambioCalificacion(
  codigo: string,
  calificacion: number | null,
  codigosAprobados: ReadonlySet<string>,
  correlatividades: Record<string, string[]> = PLAN.correlatividades,
): string | null {
  if (calificacion !== null) {
    if (!esCalificacion(calificacion)) {
      return `La calificación debe ser un número entero entre ${CALIFICACION_MINIMA} y ${CALIFICACION_MAXIMA}.`;
    }
    if (
      !(correlatividades[codigo] ?? []).every((correlativa) => codigosAprobados.has(correlativa))
    ) {
      return "No se puede aprobar esta materia hasta aprobar todas sus correlativas.";
    }
  } else if (
    codigosAprobados.has(codigo) &&
    Object.entries(correlatividades).some(
      ([dependiente, correlativasDependiente]) =>
        codigosAprobados.has(dependiente) && correlativasDependiente.includes(codigo),
    )
  ) {
    return "Todavía hay materias dependientes de esta que están aprobadas. No se le puede quitar la aprobación.";
  }

  return null;
}
