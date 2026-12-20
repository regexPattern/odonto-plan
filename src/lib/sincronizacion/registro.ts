import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { normalizarAprobadas } from "#lib/plan/progreso.js";
import { type Cuenta, esCuenta } from "./sesion.js";

export type RegistroSincronizacion = {
  cuenta: Cuenta | null;
  version: string | null;
  base: MateriaAprobada[];
  cambiosPendientes: boolean;
  modificado: string | null;
};

export type AlmacenamientoSincronizacion = {
  leerRegistro(): RegistroSincronizacion | null;
  guardarRegistro(registro: RegistroSincronizacion): void;
  borrarRegistro(): void;
};

export const registroSinBase = (
  cuenta: Cuenta,
  modificado: string | null,
): RegistroSincronizacion => ({
  cuenta,
  version: null,
  base: [],
  cambiosPendientes: false,
  modificado,
});

export function normalizarRegistro(datos: unknown): RegistroSincronizacion | null {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) return null;
  const { cuenta, version, base, cambiosPendientes, modificado } = datos as Record<string, unknown>;
  const versionConBase = typeof version === "string" && Array.isArray(base) ? version : null;
  return {
    cuenta: esCuenta(cuenta) ? cuenta : null,
    version: versionConBase,
    base: versionConBase !== null ? normalizarAprobadas(base) : [],
    cambiosPendientes: cambiosPendientes === true,
    modificado: typeof modificado === "string" ? modificado : null,
  };
}
