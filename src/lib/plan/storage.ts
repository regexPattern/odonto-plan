import { browser } from "$app/env";
import { CLAVES, guardarPersistido, leerPersistido } from "#lib/storage.js";
import type { MateriaAprobada } from "./calificacion.js";

export const cargarMateriasAprobadas = (): MateriaAprobada[] | null => {
  if (!browser) return null;

  try {
    const datosPersistidos = leerPersistido(CLAVES.materiasAprobadas);
    if (datosPersistidos === null) return null;

    const datos: unknown = JSON.parse(datosPersistidos);
    if (!Array.isArray(datos)) return null;
    return datos.filter(
      (materia): materia is MateriaAprobada =>
        materia !== null &&
        typeof materia === "object" &&
        typeof materia.codigo === "string" &&
        typeof materia.calificacion === "number",
    );
  } catch {
    return null;
  }
};

/** Lanza si no se puede escribir: quien llama decide cómo avisarlo. */
export const guardarMateriasAprobadas = (materiasAprobadas: readonly MateriaAprobada[]) => {
  guardarPersistido(CLAVES.materiasAprobadas, JSON.stringify(materiasAprobadas));
};
