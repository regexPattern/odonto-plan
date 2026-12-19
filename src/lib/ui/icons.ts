/** Más fino que el 2.2 por defecto de kawaii, en unidades de su grilla de 24: escala con el tamaño. */
const TRAZO_INTERFAZ = 1.8;

const interfaz = (size: number) => ({ size, strokeWidth: TRAZO_INTERFAZ }) as const;

export const ICONO = {
  texto: interfaz(16),
  titulo: interfaz(20),
  control: interfaz(24),
} as const;

/** La estrella kawaii ocupa menos que su grilla: se agranda manteniendo el trazo en píxeles de `nivel`. */
export const agrandado = (nivel: { size: number }, size: number) =>
  ({ size, strokeWidth: (TRAZO_INTERFAZ * nivel.size) / size }) as const;

const TRAZO_LOGO = 0.98;

export const mascota = (size: number) => ({ size, strokeWidth: TRAZO_LOGO }) as const;
