import type { Viewport } from "@xyflow/svelte";
import { indiceAnioDe } from "#lib/plan/index.js";
import { indiceAnioActual } from "#lib/plan/progreso.js";
import progreso from "#lib/progreso/state.svelte.js";
import { CLAVES, guardarJson, leerJson } from "#lib/storage.js";
import { animarVista, type ControlVista, type OpcionesAnimacion } from "./animation.js";
import { MAX_ZOOM, MIN_ZOOM, NODOS, vistaParaAnio } from "./layout.js";

/** El prerender no conoce el ancho de la pantalla. */
export const VISTA_PRERENDER: Viewport = { x: 0, y: 100, zoom: 1 };

function esVistaValida(valor: unknown): valor is Viewport {
  if (typeof valor !== "object" || valor === null) return false;
  const { x, y, zoom } = valor as Record<string, unknown>;
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    typeof zoom === "number" &&
    zoom >= MIN_ZOOM &&
    zoom <= MAX_ZOOM
  );
}

export function cargarVista(): Viewport {
  const guardada = leerJson(CLAVES.vista);
  if (!esVistaValida(guardada)) return vistaParaAnio(0, window.innerWidth);
  const { x, y, zoom } = guardada;
  return { x, y, zoom };
}

export const guardarVista = (vista: Viewport) => guardarJson(CLAVES.vista, vista);

export const centrarAnio = (flow: ControlVista, anio: number, opciones?: OpcionesAnimacion) =>
  animarVista(flow, vistaParaAnio(anio, window.innerWidth), opciones);

export const centrarAnioActual = (flow: ControlVista, opciones?: OpcionesAnimacion) =>
  centrarAnio(flow, indiceAnioActual(progreso.aprobadas), opciones);

const MARGEN_INFERIOR = 100;
const MARGEN_SOBRE_PANEL = 50;

export function mostrarMateria(flow: ControlVista, codigo: string, tapadoDesde?: number) {
  const anio = indiceAnioDe(codigo);
  const nodo = NODOS.find((n) => n.id === codigo);
  if (anio === -1 || !nodo) return;

  let limite = window.innerHeight - MARGEN_INFERIOR;
  if (tapadoDesde !== undefined) limite = Math.min(limite, tapadoDesde - MARGEN_SOBRE_PANEL);

  const { x, y } = nodo.position;
  const { width, height } = nodo.data;
  const vista = vistaParaAnio(anio, window.innerWidth);
  const actual = flow.getViewport();
  const visible =
    x * actual.zoom + actual.x >= 0 &&
    (x + width) * actual.zoom + actual.x <= window.innerWidth &&
    y * actual.zoom + actual.y >= vista.y &&
    (y + height) * actual.zoom + actual.y <= limite;
  if (visible) return;

  const abajo = (y + height) * vista.zoom;
  animarVista(flow, { ...vista, y: Math.min(vista.y, limite - abajo) });
}
