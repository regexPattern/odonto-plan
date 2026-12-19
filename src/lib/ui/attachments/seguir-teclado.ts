import type { Attachment } from "svelte/attachments";

/**
 * iOS/iPadOS abre el teclado achicando solo el viewport visual y desplazando la página para
 * mostrar el input: un panel posicionado contra el viewport de layout queda corrido o cortado.
 * Esto ajusta el panel al viewport visual y revierte el scroll de la página.
 */
/** Menos que esto tapado es la barra del navegador, no el teclado. */
const ALTO_MINIMO_TECLADO = 80;
const ALTO_MINIMO_PANEL = 160;
const MARGEN_SOBRE_TECLADO = 8;
/** Lo que tarda iOS en terminar de abrir el teclado. */
const ESPERA_TECLADO_MS = 300;
const MARGEN_SOBRE_INPUT = 72;

export const seguirTeclado: Attachment<HTMLElement> = (nodo) => {
  const vv = window.visualViewport;
  if (!vv) return;
  const ajustar = () => {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    const tapado = window.innerHeight - vv.height - vv.offsetTop;
    if (tapado > ALTO_MINIMO_TECLADO) {
      const arriba = nodo.getBoundingClientRect().top;
      const disponible = vv.offsetTop + vv.height - arriba - MARGEN_SOBRE_TECLADO;
      nodo.style.maxHeight = `${Math.max(ALTO_MINIMO_PANEL, disponible)}px`;
    } else {
      nodo.style.maxHeight = "";
    }
  };
  const alEnfocar = (e: FocusEvent) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement)) return;
    setTimeout(() => {
      ajustar();
      const dentro = input.getBoundingClientRect().top - nodo.getBoundingClientRect().top;
      nodo.scrollTo({ top: nodo.scrollTop + dentro - MARGEN_SOBRE_INPUT, behavior: "smooth" });
    }, ESPERA_TECLADO_MS);
  };
  vv.addEventListener("resize", ajustar);
  vv.addEventListener("scroll", ajustar);
  nodo.addEventListener("focusin", alEnfocar);
  return () => {
    vv.removeEventListener("resize", ajustar);
    vv.removeEventListener("scroll", ajustar);
    nodo.removeEventListener("focusin", alEnfocar);
  };
};
