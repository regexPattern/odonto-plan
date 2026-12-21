export const CLAVES = {
  materiasAprobadas: "odonto-plan:materias-aprobadas:v1",
  sincronizacion: "odonto-plan:sincronizacion:v1",
  fotoCuenta: "odonto-plan:foto-cuenta:v1",
  paleta: "odonto-plan:paleta:v1",
  vista: "odonto-plan:viewport:v1",
  introVista: "odonto-plan:intro-vista:v1",
  ayudaVista: "odonto-plan:ayuda-vista:v1",
} as const;

export type Clave = (typeof CLAVES)[keyof typeof CLAVES];

export function leer(clave: Clave): string | null {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
}

export function guardar(clave: Clave, valor: string): boolean {
  try {
    localStorage.setItem(clave, valor);
    return true;
  } catch {
    return false;
  }
}

export function borrar(clave: Clave): boolean {
  try {
    localStorage.removeItem(clave);
    return true;
  } catch {
    return false;
  }
}

export function leerJson(clave: Clave): unknown {
  const valor = leer(clave);
  if (valor === null) return null;
  try {
    return JSON.parse(valor);
  } catch {
    return null;
  }
}

export const guardarJson = (clave: Clave, valor: unknown) => guardar(clave, JSON.stringify(valor));
