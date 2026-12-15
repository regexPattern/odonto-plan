import plan from "./plan.json";

export type Plan = {
  anios: AnioPlan[];
  correlatividades: {
    [codigoMateria: string]: string[];
  };
};

export type AnioPlan = {
  descripcion: string;
  materias: MateriaPlan[];
};

export type Duracion = "Bimestral" | "Semestral" | "Anual";

export type MateriaPlan = {
  codigo: string;
  nombre: string;
  /** `null` en las electivas, que no tienen cuatrimestre fijo. */
  cuatriInicial: (1 | 2) | [1, 2] | null;
  duracion: Duracion;
  horas: string;
};

export const PLAN = plan as Plan;

/** Todas las materias en el orden de plan.json (el código de sincronización depende de él). */
export const MATERIAS: readonly MateriaPlan[] = PLAN.anios.flatMap(({ materias }) => materias);

export const esElectiva = (materia: MateriaPlan) => materia.cuatriInicial === null;

/** Un año de electivas es el que solo tiene electivas (la última columna del plan). */
export const esAnioElectivas = (anio: AnioPlan) => anio.materias.every(esElectiva);

export const correlativasDe = (codigo: string): readonly string[] =>
  PLAN.correlatividades[codigo] ?? [];

const CON_DEPENDIENTES = new Set(Object.values(PLAN.correlatividades).flat());

/** Si alguna otra materia tiene a esta como correlativa. */
export const tieneDependientes = (codigo: string) => CON_DEPENDIENTES.has(codigo);

export const indiceAnioDe = (codigo: string) =>
  PLAN.anios.findIndex(({ materias }) => materias.some((m) => m.codigo === codigo));
