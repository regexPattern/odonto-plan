import { motion } from "@withicons/motion/runtime";
import type { Attachment } from "svelte/attachments";

/** Solo el foco visible anima: bits-ui devuelve el foco al botón al cerrar un popover. */
export const animar =
  (nombre: string, preset?: string): Attachment<HTMLElement> =>
  (nodo) => {
    const disparador = nodo.closest<HTMLElement>(".wm-trigger") ?? nodo;
    const filtrarFoco = (e: FocusEvent) => {
      if (!(e.target as HTMLElement).matches(":focus-visible")) e.stopImmediatePropagation();
    };
    // Se registra antes que los listeners de motion() para poder cortarlos.
    disparador.addEventListener("focusin", filtrarFoco);
    const animacion = motion(nodo, nombre, {
      trigger: "hover",
      ...(preset && { preset }),
    } as Parameters<typeof motion>[2]);
    return () => {
      animacion.destroy();
      disparador.removeEventListener("focusin", filtrarFoco);
    };
  };
