import type { Attachment } from "svelte/attachments";

/** bits-ui pone `tabindex="-1"` en las pestañas inactivas (roving tabindex): Tab se las saltearía. */
export const tabulable: Attachment<HTMLElement> = (nodo) => {
  const forzar = () => nodo.getAttribute("tabindex") !== "0" && (nodo.tabIndex = 0);
  forzar();
  const observador = new MutationObserver(forzar);
  observador.observe(nodo, { attributes: true, attributeFilter: ["tabindex"] });
  return () => observador.disconnect();
};
