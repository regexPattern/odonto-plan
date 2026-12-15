import type { Viewport } from "@xyflow/svelte";
import { CLAVES, guardarPersistido, leerPersistido } from "#lib/storage.js";
import { MAX_ZOOM, MIN_ZOOM, vistaParaAnio } from "./layout.js";

export const VISTA_CBC: Viewport = { x: 0, y: 100, zoom: 1 };

export function cargarViewport(): Viewport {
  const inicial = typeof window === "undefined" ? VISTA_CBC : vistaParaAnio(0, window.innerWidth);
  try {
    const { x, y, zoom } = JSON.parse(leerPersistido(CLAVES.viewport) ?? "null");
    const valido = [x, y, zoom].every(Number.isFinite) && zoom >= MIN_ZOOM && zoom <= MAX_ZOOM;
    return valido ? { x, y, zoom } : inicial;
  } catch {
    return inicial;
  }
}

export function guardarViewport(vista: Viewport) {
  try {
    guardarPersistido(CLAVES.viewport, JSON.stringify(vista));
  } catch {}
}
