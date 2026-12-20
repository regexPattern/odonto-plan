// Registro de la sincronización automática: lo que el dispositivo recuerda de la última
// sincronización con Google Drive. Vive en localStorage para sobrevivir a una recarga y
// compartirse entre pestañas.

import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { normalizarAprobadas } from "#lib/plan/progreso.js";
import { type Cuenta, esCuenta } from "./sesion.js";

export type RegistroSincronizacion = {
  /** La cuenta de Google con la que se sincronizó este dispositivo. */
  cuenta: Cuenta | null;
  /** La `version` del archivo de Google Drive con la que se sincronizó por última vez. */
  version: string | null;
  /** Copia del último progreso sincronizado con Google Drive: la base para combinar (ADR 0003). */
  base: MateriaAprobada[];
  /** Si hay cambios locales de progreso que todavía no se subieron a Google Drive. */
  cambiosPendientes: boolean;
  /** Cuándo cambió el progreso del dispositivo (ISO 8601). */
  modificado: string | null;
};

export type AlmacenamientoSincronizacion = {
  leerRegistro(): RegistroSincronizacion | null;
  /** Puede lanzar si el almacenamiento falla. */
  guardarRegistro(registro: RegistroSincronizacion): void;
  borrarRegistro(): void;
};

/**
 * El registro de una cuenta que todavía no tiene base: la primera conexión no pudo sincronizar
 * (conflicto o archivo ilegible), pero el dispositivo ya recuerda con qué cuenta conectó.
 */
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

/**
 * Valida un registro leído del almacenamiento, o `null` si no lo es. Descarta las materias
 * desconocidas y las calificaciones inválidas de la base, igual que el progreso local.
 */
export function normalizarRegistro(datos: unknown): RegistroSincronizacion | null {
  if (datos === null || typeof datos !== "object" || Array.isArray(datos)) return null;
  const { cuenta, version, base, cambiosPendientes, modificado } = datos as Record<string, unknown>;
  // Si falta la base, se descarta la versión para combinar contra base vacía (ADR 0003).
  const versionConBase = typeof version === "string" && Array.isArray(base) ? version : null;
  return {
    cuenta: esCuenta(cuenta) ? cuenta : null,
    version: versionConBase,
    base: versionConBase !== null ? normalizarAprobadas(base) : [],
    cambiosPendientes: cambiosPendientes === true,
    modificado: typeof modificado === "string" ? modificado : null,
  };
}
