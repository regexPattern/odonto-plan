/** Lluvia suave de confetti desde todo el ancho de la pantalla, durante `duracion` ms. */
export async function lanzarConfetti(duracion = 3000) {
  const { default: confetti } = await import("canvas-confetti");
  const comun = { gravity: 1.1, ticks: 250, scalar: 0.9 };
  const fin = Date.now() + duracion;

  const frame = () => {
    // Arriba: cae desde todo el ancho.
    confetti({
      ...comun,
      particleCount: 4,
      angle: 90,
      spread: 100,
      startVelocity: 25,
      drift: (Math.random() - 0.5) * 0.8,
      origin: { x: Math.random(), y: -0.05 },
    });
    // Costados: pocas partículas y velocidad moderada, para que no sea un chorro.
    if (Math.random() < 0.5) {
      const izquierda = Math.random() < 0.5;
      confetti({
        ...comun,
        particleCount: 2,
        angle: izquierda ? 60 : 120,
        spread: 60,
        startVelocity: 30,
        origin: { x: izquierda ? 0 : 1, y: 0.4 + Math.random() * 0.3 },
      });
    }
    // Abajo: sube suave desde el borde inferior y vuelve a caer.
    if (Math.random() < 0.6) {
      confetti({
        ...comun,
        particleCount: 2,
        angle: 90,
        spread: 120,
        startVelocity: 28,
        origin: { x: Math.random(), y: 1.05 },
      });
    }
    if (Date.now() < fin) requestAnimationFrame(frame);
  };
  frame();
}
