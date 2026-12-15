import type { Attachment } from "svelte/attachments";

/**
 * iOS/iPadOS abre el teclado achicando solo el viewport visual y desplazando la página para
 * mostrar el input: un panel posicionado contra el viewport de layout queda corrido o cortado.
 * Esto ajusta el panel al viewport visual y revierte el scroll de la página.
 */
export const seguirTeclado: Attachment<HTMLElement> = (nodo) => {
  const vv = window.visualViewport;
  if (!vv) return;
  const ajustar = () => {
    if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    const tapado = window.innerHeight - vv.height - vv.offsetTop;
    if (tapado > 80) {
      // El panel arranca bajo la barra de herramientas: solo puede ocupar lo que queda
      // entre su borde superior y el teclado.
      const arriba = nodo.getBoundingClientRect().top;
      nodo.style.maxHeight = `${Math.max(160, vv.offsetTop + vv.height - arriba - 8)}px`;
    } else {
      nodo.style.maxHeight = "";
    }
  };
  const alEnfocar = (e: FocusEvent) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    setTimeout(() => {
      ajustar();
      // Se desplaza el contenido del panel (no la página) hasta mostrar el input, sin dejar espacio vacío.
      if (!(e.target instanceof HTMLElement)) return;
      const dentro = e.target.getBoundingClientRect().top - nodo.getBoundingClientRect().top;
      nodo.scrollTo({ top: nodo.scrollTop + dentro - 72, behavior: "smooth" });
    }, 300);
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
