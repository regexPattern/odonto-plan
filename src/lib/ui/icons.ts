export const COLOR_ADVERTENCIA = "fill-yellow-300 text-yellow-950";

const TRAZO_INTERFAZ = 1.8;

const interfaz = (size: number) => ({ size, strokeWidth: TRAZO_INTERFAZ }) as const;

export const ICONO = {
  texto: interfaz(16),
  titulo: interfaz(20),
  control: interfaz(24),
} as const;

export const conTrazoDe = (nivel: { size: number }, size: number) =>
  ({ size, strokeWidth: (TRAZO_INTERFAZ * nivel.size) / size }) as const;

const TRAZO_LOGO = 0.98;

export const mascota = (size: number) => ({ size, strokeWidth: TRAZO_LOGO }) as const;
