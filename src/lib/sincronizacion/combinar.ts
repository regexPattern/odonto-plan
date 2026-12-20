import type { MateriaAprobada } from "#lib/plan/calificacion.js";

export type ConflictoMateria = {
  codigo: string;
  dispositivo: number | null;
  drive: number | null;
};

export type ResultadoCombinacion = {
  materias: MateriaAprobada[];
  conflictos: ConflictoMateria[];
};

export const aMapa = (materias: readonly MateriaAprobada[]) =>
  new Map(materias.map(({ codigo, calificacion }) => [codigo, calificacion]));

export const clonarMaterias = (materias: readonly MateriaAprobada[]): MateriaAprobada[] =>
  materias.map(({ codigo, calificacion }) => ({ codigo, calificacion }));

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
