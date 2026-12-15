/** Mismo breakpoint que `lg:` de Tailwind: desde acá la ficha de materia va en una esquina. */
export const esEscritorio = () => window.matchMedia("(min-width: 1024px)").matches;

/** Espera a que lo pendiente se pinte (un frame). */
export const siguienteFrame = () =>
  new Promise<number>((resolver) => requestAnimationFrame(resolver));
