// Incrementar ante cambios incompatibles en los datos persistidos.
// Mantener sincronizada con los scripts de src/app.html.
export const STORAGE_VERSION: number = 1;

/**
 * Todas las claves de localStorage (sin el sufijo de versión). src/app.html lee algunas
 * antes del primer paint: mantenerlas sincronizadas.
 */
export const CLAVES = {
  materiasAprobadas: "odonto-plan:materias-aprobadas",
  paleta: "odonto-plan:paleta",
  viewport: "odonto-plan:viewport",
  introVista: "odonto-plan:intro-vista",
  ayudaVista: "odonto-plan:ayuda-vista",
} as const;

export type Clave = (typeof CLAVES)[keyof typeof CLAVES];

export const claveVersionada = (clave: Clave, version = STORAGE_VERSION): string =>
  `${clave}:v${version}`;

export const leerPersistido = (clave: Clave, version = STORAGE_VERSION): string | null => {
  const claveActual = claveVersionada(clave, version);
  const valor = localStorage.getItem(claveActual);
  if (valor !== null || version !== 1) return valor;

  // Solo v1 admite el formato original sin versión. Nunca recuperar datos
  // antiguos después de incrementar la versión por un cambio incompatible.
  const anterior = localStorage.getItem(clave);
  if (anterior !== null) localStorage.setItem(claveActual, anterior);
  return anterior;
};

export const guardarPersistido = (clave: Clave, valor: string): void => {
  localStorage.setItem(claveVersionada(clave), valor);
};

/** Marca de "ya se vio" (intro, ayuda). Sin acceso a localStorage cuenta como no vista. */
export const fueVisto = (clave: Clave): boolean => {
  try {
    return leerPersistido(clave) !== null;
  } catch {
    return false;
  }
};

export const marcarVisto = (clave: Clave): void => {
  try {
    guardarPersistido(clave, "1");
  } catch {
    // Sin acceso a localStorage: no se recuerda.
  }
};
