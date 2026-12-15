import { PLAN } from "./index.js";

export const CALIFICACION_MINIMA = 0;
export const CALIFICACION_MAXIMA = 10;
export const CALIFICACION_APROBACION = 4;

export type MateriaAprobada = {
  codigo: string;
  calificacion: number;
};

export const esCalificacionAprobada = (calificacion: unknown): calificacion is number =>
  typeof calificacion === "number" &&
  Number.isInteger(calificacion) &&
  calificacion >= CALIFICACION_APROBACION &&
  calificacion <= CALIFICACION_MAXIMA;

/** Devuelve un mensaje de error si el cambio no es válido, o `null` si se puede aplicar. */
export function validarCambioCalificacion(
  codigo: string,
  calificacion: number,
  codigosAprobados: ReadonlySet<string>,
  correlatividades: Record<string, string[]> = PLAN.correlatividades,
): string | null {
  if (
    !Number.isInteger(calificacion) ||
    calificacion < CALIFICACION_MINIMA ||
    calificacion > CALIFICACION_MAXIMA
  ) {
    return `La calificación debe ser un número entero entre ${CALIFICACION_MINIMA} y ${CALIFICACION_MAXIMA}.`;
  }

  if (calificacion >= CALIFICACION_APROBACION) {
    if (!(correlatividades[codigo] ?? []).every((requisito) => codigosAprobados.has(requisito))) {
      return "No se puede aprobar esta materia hasta aprobar todas sus correlativas.";
    }
  } else if (
    codigosAprobados.has(codigo) &&
    Object.entries(correlatividades).some(
      ([dependiente, requisitosDependiente]) =>
        codigosAprobados.has(dependiente) && requisitosDependiente.includes(codigo),
    )
  ) {
    return "Todavía hay materias correlativas aprobadas que dependen de esta materia. No se puede desaprobar.";
  }

  return null;
}
