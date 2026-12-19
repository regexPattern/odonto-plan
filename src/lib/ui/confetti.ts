export async function lanzarConfetti(duracionMs = 3000) {
  const { default: confetti } = await import("canvas-confetti");
  const comun = { gravity: 1.1, ticks: 250, scalar: 0.9 };
  const fin = Date.now() + duracionMs;

  const frame = () => {
    confetti({
      ...comun,
      particleCount: 4,
      angle: 90,
      spread: 100,
      startVelocity: 25,
      drift: (Math.random() - 0.5) * 0.8,
      origin: { x: Math.random(), y: -0.05 },
    });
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
