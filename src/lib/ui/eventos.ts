/** Eventos de window con los que la ayuda abre o resalta otras partes de la interfaz. */
export const EVENTOS_AYUDA = {
  progreso: "ayuda-progreso",
  sincronizar: "ayuda-sincronizar",
} as const;

export type EventoAyuda = (typeof EVENTOS_AYUDA)[keyof typeof EVENTOS_AYUDA];

export const emitirAyuda = (evento: EventoAyuda) => window.dispatchEvent(new CustomEvent(evento));

/** Devuelve la función que deja de escuchar (sirve como retorno de `$effect`/`onMount`). */
export function escucharAyuda(evento: EventoAyuda, alRecibir: () => void) {
  window.addEventListener(evento, alRecibir);
  return () => window.removeEventListener(evento, alRecibir);
}

/**
 * Llama a `alPresionar` con cada pointerdown sobre el canvas del grafo (fuera de los paneles).
 * Sirve para cerrar lo que abrió la ayuda aunque haya varios menús abiertos a la vez.
 */
export function escucharClicEnCanvas(alPresionar: () => void) {
  const filtrar = (e: PointerEvent) => {
    const el = e.target as Element | null;
    if (el?.closest(".svelte-flow") && !el.closest(".svelte-flow__panel")) alPresionar();
  };
  window.addEventListener("pointerdown", filtrar, true);
  return () => window.removeEventListener("pointerdown", filtrar, true);
}
