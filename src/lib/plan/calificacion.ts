import { PLAN } from "./index.js";

/** Solo las materias aprobadas tienen calificación: la nota del final, de 4 a 10. */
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

/**
 * Valida aprobar una materia con `calificacion`, o quitarle la aprobación con `null`.
 * Devuelve un mensaje de error si el cambio no es válido, o `null` si se puede aplicar.
 */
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
