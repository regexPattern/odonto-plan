import type { ConflictoMateria } from "./combinar.js";
import type { Cuenta } from "./sesion.js";

export type EstadoSincronizacion =
  | { tipo: "iniciando" }
  | { tipo: "no-conectado" }
  | { tipo: "sincronizado" }
  | { tipo: "sincronizando" }
  | { tipo: "sin-conexion" }
  | { tipo: "conflicto"; conflictos: ConflictoMateria[] }
  | { tipo: "sesion-cerrada" }
  | { tipo: "formato-nuevo" }
  | { tipo: "archivo-ilegible" };

export type TipoEstado = EstadoSincronizacion["tipo"];

export type Instantanea = {
  estado: EstadoSincronizacion;
  cuenta: Cuenta | null;
};

const SIN_SESION: ReadonlySet<TipoEstado> = new Set(["no-conectado", "sesion-cerrada"]);

const PAUSADOS: ReadonlySet<TipoEstado> = new Set([
  ...SIN_SESION,
  "conflicto",
  "formato-nuevo",
  "archivo-ilegible",
]);

export const estaPausada = (tipo: TipoEstado) => PAUSADOS.has(tipo);

export const estaActiva = (tipo: Exclude<TipoEstado, "iniciando">) => !SIN_SESION.has(tipo);

export type IndicadorDeEstado = "sin-conexion" | "atencion";

const INDICADOR_POR_ESTADO: Record<TipoEstado, IndicadorDeEstado | null> = {
  iniciando: null,
  "no-conectado": null,
  sincronizado: null,
  sincronizando: null,
  "sin-conexion": "sin-conexion",
  conflicto: "atencion",
  "sesion-cerrada": "atencion",
  "formato-nuevo": "atencion",
  "archivo-ilegible": "atencion",
};

export const indicadorDeEstado = (tipo: TipoEstado): IndicadorDeEstado | null =>
  INDICADOR_POR_ESTADO[tipo];
