// Estados de la sincronización automática, tal como los publica el motor y los muestra la app.

import type { ConflictoMateria } from "./combinar.js";
import type { Cuenta } from "./sesion.js";

export type EstadoSincronizacion =
  /** Todavía no se sabe si el dispositivo está conectado. */
  | { tipo: "iniciando" }
  | { tipo: "no-conectado" }
  | { tipo: "sincronizado" }
  /** Subiendo o bajando el progreso. */
  | { tipo: "sincronizando" }
  /** Sin red o con Google Drive caído: los cambios quedan guardados en el dispositivo. */
  | { tipo: "sin-conexion" }
  /** Una o más materias cambiaron de forma distinta en ambos lados. Pausa la sincronización. */
  | { tipo: "conflicto"; conflictos: ConflictoMateria[] }
  /** Google revocó o venció la sesión: hay que reconectar. */
  | { tipo: "sesion-cerrada" }
  /** El archivo en Google Drive tiene un formato más nuevo que el de esta versión de la app. */
  | { tipo: "formato-nuevo" }
  /** El archivo en Google Drive existe pero no se puede leer: no se pisa sin preguntar. */
  | { tipo: "archivo-ilegible" };

export type TipoEstado = EstadoSincronizacion["tipo"];

export type Instantanea = {
  estado: EstadoSincronizacion;
  /** La cuenta de Google conectada, cuando se conoce. */
  cuenta: Cuenta | null;
};

/** Sin sesión de Google Drive: el estudiante tiene que conectar (o reconectar) su cuenta. */
const SIN_SESION: ReadonlySet<TipoEstado> = new Set(["no-conectado", "sesion-cerrada"]);

/** Estados en los que el motor no sincroniza hasta que el estudiante haga algo o recargue. */
const PAUSADOS: ReadonlySet<TipoEstado> = new Set([
  ...SIN_SESION,
  "conflicto",
  "formato-nuevo",
  "archivo-ilegible",
]);

export const estaPausada = (tipo: TipoEstado) => PAUSADOS.has(tipo);

/**
 * Si la sincronización automática está activa: todo cambio de progreso se va a subir a Google
 * Drive, aunque ahora esté pausada por un conflicto o un problema con el archivo. Mientras el
 * estado es "iniciando" todavía no se sabe: lo decide quien llama.
 */
export const estaActiva = (tipo: Exclude<TipoEstado, "iniciando">) => !SIN_SESION.has(tipo);
