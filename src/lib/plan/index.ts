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
  cuatriInicial: (1 | 2) | [1, 2] | null;
  duracion: Duracion;
  horas: string;
};

export const PLAN = plan as Plan;

/** Todas las materias en el orden de plan.json (el código de sincronización depende de él). */
export const MATERIAS: readonly MateriaPlan[] = PLAN.anios.flatMap(({ materias }) => materias);

const MATERIA_POR_CODIGO = new Map(MATERIAS.map((materia) => [materia.codigo, materia]));

export const materiaDe = (codigo: string) => MATERIA_POR_CODIGO.get(codigo);

export const esElectiva = (materia: MateriaPlan) => materia.cuatriInicial === null;

export const esAnioElectivas = (anio: AnioPlan) => anio.materias.every(esElectiva);

export const correlativasDe = (codigo: string): readonly string[] =>
  PLAN.correlatividades[codigo] ?? [];

const CON_DEPENDIENTES = new Set(Object.values(PLAN.correlatividades).flat());

export const tieneDependientes = (codigo: string) => CON_DEPENDIENTES.has(codigo);

export const indiceAnioDe = (codigo: string) =>
  PLAN.anios.findIndex(({ materias }) => materias.some((m) => m.codigo === codigo));
