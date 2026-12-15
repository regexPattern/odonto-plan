import type { Attachment } from "svelte/attachments";

/**
 * Fuerza `tabindex="0"`. Bits usa roving tabindex (-1 en la pestaña inactiva); con esto Tab
 * recorre todas las pestañas.
 */
export const tabulable: Attachment<HTMLElement> = (nodo) => {
  const forzar = () => nodo.getAttribute("tabindex") !== "0" && (nodo.tabIndex = 0);
  forzar();
  const observador = new MutationObserver(forzar);
  observador.observe(nodo, { attributes: true, attributeFilter: ["tabindex"] });
  return () => observador.disconnect();
};
