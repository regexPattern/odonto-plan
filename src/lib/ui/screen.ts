/** Mismo breakpoint que `lg:` de Tailwind. */
export const esEscritorio = () => window.matchMedia("(min-width: 1024px)").matches;

export const siguienteFrame = () =>
  new Promise<number>((resolver) => requestAnimationFrame(resolver));
