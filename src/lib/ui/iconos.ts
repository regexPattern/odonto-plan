/**
 * Escala y grosor de los íconos de @withicons, para que todos acompañen al logo.
 *
 * Íconos de interfaz: trazo relativo a la grilla de 24, más fino que el 2.2 por defecto de kawaii
 * pero escalando con el tamaño, para que el contorno conserve su proporción con los detalles del
 * dibujo (ojos, mejillas, brillos). Se usan esparciendo el nivel: `<Icono {...ICONO.texto} />`.
 */
const TRAZO_INTERFAZ = 1.8;

const interfaz = (size: number) => ({ size, strokeWidth: TRAZO_INTERFAZ }) as const;

export const ICONO = {
  /** Junto a texto `text-sm`. */
  texto: interfaz(16),
  /** Junto a texto de tamaño base o de título: encabezado de panel, su cerrar, datos de la materia. */
  titulo: interfaz(20),
  /** Botones de la barra de herramientas, controles del grafo y acentos junto a títulos grandes. */
  control: interfaz(24),
} as const;

/**
 * Para dibujos que ocupan menos de su grilla (la estrella kawaii): se dibuja a `size` para igualar
 * en tamaño visual a los íconos de `nivel`, con el mismo trazo en píxeles que ellos. Centrarlo en
 * una caja del tamaño de `nivel` para que no corra el layout.
 */
export const agrandado = (nivel: { size: number }, size: number) =>
  ({ size, strokeWidth: (TRAZO_INTERFAZ * nivel.size) / size }) as const;

/** Grosor del contorno del logo sobre la grilla de 24: escala con el tamaño, como el logo. */
const TRAZO_LOGO = 0.98;

/** El diente de portada de la introducción: el logo a otro tamaño, no un ícono. */
export const mascota = (size: number) => ({ size, strokeWidth: TRAZO_LOGO }) as const;
