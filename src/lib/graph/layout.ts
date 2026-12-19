import { Position, type Edge, type XYPosition } from "@xyflow/svelte";
import {
  correlativasDe,
  esAnioElectivas,
  PLAN,
  tieneDependientes,
  type MateriaPlan,
} from "#lib/plan/index.js";
import { estadoMateria } from "#lib/plan/progreso.js";
import type { NodoAnio, NodoMateria, NodoPlan } from "./types.js";

const ANCHO_MATERIA = 256;
const ALTO_MATERIA = 72;
const ALTO_ANIO = 40;
const TAMANIO_HANDLE = 6;
const SEPARACION_CUATRIMESTRES = 80;
const ANCHO_ANIO = ANCHO_MATERIA * 2 + SEPARACION_CUATRIMESTRES;
const DISTANCIA_ENTRE_ANIOS = ANCHO_ANIO + 160;
const DISTANCIA_ENTRE_FILAS = 110;
const INICIO_MATERIAS_Y = ALTO_ANIO + (DISTANCIA_ENTRE_FILAS - ALTO_MATERIA);

export const MIN_ZOOM = 0.4;
export const MAX_ZOOM = 1;

const MARGEN_LATERAL = 16;
/** Mismo breakpoint que `sm:` de Tailwind. */
const ANCHO_SM = 640;
const MARGEN_SUPERIOR = 100;
const MARGEN_SUPERIOR_MOBILE = 72;

export function vistaParaAnio(anio: number, ancho: number) {
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (ancho - MARGEN_LATERAL) / ANCHO_ANIO));
  return {
    x: ancho / 2 - (anio * DISTANCIA_ENTRE_ANIOS + ANCHO_ANIO / 2) * zoom,
    y: ancho < ANCHO_SM ? MARGEN_SUPERIOR_MOBILE : MARGEN_SUPERIOR,
    zoom,
  };
}

const posiciones = new Map<string, XYPosition>();

function apilar(materias: readonly MateriaPlan[], x: number, y: number) {
  for (const [fila, materia] of materias.entries()) {
    posiciones.set(materia.codigo, { x, y: y + fila * DISTANCIA_ENTRE_FILAS });
  }
  return y + materias.length * DISTANCIA_ENTRE_FILAS;
}

for (const [indice, anio] of PLAN.anios.entries()) {
  const x1 = indice * DISTANCIA_ENTRE_ANIOS;
  const x2 = x1 + ANCHO_MATERIA + SEPARACION_CUATRIMESTRES;
  const xCentro = x1 + (ANCHO_ANIO - ANCHO_MATERIA) / 2;

  if (esAnioElectivas(anio)) {
    apilar(anio.materias, xCentro, INICIO_MATERIAS_Y);
    continue;
  }

  const anuales = anio.materias.filter((m) => m.duracion === "Anual");
  const cuatrimestrales = anio.materias.filter((m) => m.duracion !== "Anual");
  const primero = cuatrimestrales.filter((m) => m.cuatriInicial === 1);
  const segundo = cuatrimestrales.filter((m) => m.cuatriInicial === 2);
  const cualquiera = cuatrimestrales.filter((m) => Array.isArray(m.cuatriInicial));

  const inicioCuatrimestres = apilar(anuales, x1, INICIO_MATERIAS_Y);
  const finPrimero = apilar(primero, x1, inicioCuatrimestres);
  const finSegundo = apilar(segundo, x2, inicioCuatrimestres);
  apilar(cualquiera, xCentro, Math.max(finPrimero, finSegundo));
}

const nodosAnio: NodoAnio[] = PLAN.anios.map((anio, indice) => ({
  id: `anio-${indice}`,
  type: "anio",
  style: "pointer-events: none;",
  width: ANCHO_ANIO,
  height: ALTO_ANIO,
  position: { x: indice * DISTANCIA_ENTRE_ANIOS, y: 0 },
  data: { indice, descripcion: anio.descripcion, width: ANCHO_ANIO, height: ALTO_ANIO },
}));

const handle = (type: "source" | "target", x: number) => ({
  type,
  position: type === "source" ? Position.Right : Position.Left,
  x: x - TAMANIO_HANDLE / 2,
  y: (ALTO_MATERIA - TAMANIO_HANDLE) / 2,
  width: TAMANIO_HANDLE,
  height: TAMANIO_HANDLE,
});

const SIN_APROBADAS = new Set<string>();

const nodosMateria: NodoMateria[] = PLAN.anios.flatMap((anio) =>
  anio.materias.map((materia) => {
    const width = materia.duracion === "Anual" ? ANCHO_ANIO : ANCHO_MATERIA;
    return {
      id: materia.codigo,
      type: "materia",
      position: posiciones.get(materia.codigo)!,
      width,
      height: ALTO_MATERIA,
      handles: [
        ...(correlativasDe(materia.codigo).length > 0 ? [handle("target", 0)] : []),
        ...(tieneDependientes(materia.codigo) ? [handle("source", width)] : []),
      ],
      data: {
        codigo: materia.codigo,
        nombre: materia.nombre,
        estado: estadoMateria(materia.codigo, SIN_APROBADAS),
        calificacion: null,
        width,
        height: ALTO_MATERIA,
      },
    };
  }),
);

export const NODOS: readonly NodoPlan[] = [...nodosAnio, ...nodosMateria];

export const ARISTAS: readonly Edge[] = Object.entries(PLAN.correlatividades).flatMap(
  ([materia, correlativas]) =>
    correlativas.map((correlativa) => ({
      id: `${correlativa}->${materia}`,
      source: correlativa,
      target: materia,
    })),
);
