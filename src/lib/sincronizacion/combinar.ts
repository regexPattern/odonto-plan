// Combinación de progreso materia por materia contra un progreso base (ver ADR 0003).
// Lo que cambió de un solo lado se aplica solo; solo es conflicto de sincronización una materia
// que cambió de forma distinta en los dos lados.

import type { MateriaAprobada } from "#lib/plan/calificacion.js";

/** Una materia que cambió de forma distinta en el dispositivo y en Google Drive. */
export type ConflictoMateria = {
  codigo: string;
  /** La calificación en este dispositivo, o `null` si está sin aprobar. */
  dispositivo: number | null;
  /** La calificación en Google Drive, o `null` si está sin aprobar. */
  drive: number | null;
};

export type ResultadoCombinacion = {
  /** Materias aprobadas que se resolvieron automáticamente sin conflicto. */
  materias: MateriaAprobada[];
  /** Materias que cambiaron de forma distinta en ambos lados y requieren decisión del estudiante. */
  conflictos: ConflictoMateria[];
};

/** Las calificaciones por código de materia. */
const aMapa = (materias: readonly MateriaAprobada[]) =>
  new Map(materias.map(({ codigo, calificacion }) => [codigo, calificacion]));

export const clonarMaterias = (materias: readonly MateriaAprobada[]): MateriaAprobada[] =>
  materias.map(({ codigo, calificacion }) => ({ codigo, calificacion }));

/** Cuántas materias están aprobadas de un solo lado o con distinta calificación en cada uno. */
export function contarMateriasDistintas(
  a: readonly MateriaAprobada[],
  b: readonly MateriaAprobada[],
): number {
  const deA = aMapa(a);
  const deB = aMapa(b);
  let distintas = 0;
  for (const codigo of new Set([...deA.keys(), ...deB.keys()])) {
    if (deA.get(codigo) !== deB.get(codigo)) distintas++;
  }
  return distintas;
}

export const mismoProgreso = (a: readonly MateriaAprobada[], b: readonly MateriaAprobada[]) =>
  contarMateriasDistintas(a, b) === 0;

export function combinarProgresos(
  base: readonly MateriaAprobada[],
  dispositivo: readonly MateriaAprobada[],
  drive: readonly MateriaAprobada[],
): ResultadoCombinacion {
  const deBase = aMapa(base);
  const deDispositivo = aMapa(dispositivo);
  const deGoogleDrive = aMapa(drive);

  const codigos = new Set([...deBase.keys(), ...deDispositivo.keys(), ...deGoogleDrive.keys()]);
  const materias: MateriaAprobada[] = [];
  const conflictos: ConflictoMateria[] = [];

  for (const codigo of codigos) {
    const enBase = deBase.get(codigo) ?? null;
    const enDispositivo = deDispositivo.get(codigo) ?? null;
    const enGoogleDrive = deGoogleDrive.get(codigo) ?? null;

    if (enDispositivo === enGoogleDrive) {
      if (enDispositivo !== null) materias.push({ codigo, calificacion: enDispositivo });
    } else if (enDispositivo === enBase) {
      if (enGoogleDrive !== null) materias.push({ codigo, calificacion: enGoogleDrive });
    } else if (enGoogleDrive === enBase) {
      if (enDispositivo !== null) materias.push({ codigo, calificacion: enDispositivo });
    } else {
      conflictos.push({ codigo, dispositivo: enDispositivo, drive: enGoogleDrive });
    }
  }

  return { materias, conflictos };
}
