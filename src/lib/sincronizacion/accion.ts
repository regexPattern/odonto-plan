// Qué hacer en una sincronización automática según el registro, el progreso del dispositivo y el
// archivo en Google Drive: subir, bajar, combinar (ADR 0003), pausar por un conflicto o un problema
// con el archivo, o nada porque ya están al día. Es puro: el motor hace las escrituras, guarda el
// registro, publica el estado y emite los eventos.

import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { type ProblemaArchivo, leerArchivo } from "./archivo.js";
import {
  clonarMaterias,
  combinarProgresos,
  type ConflictoMateria,
  contarMateriasDistintas,
  mismoProgreso,
} from "./combinar.js";
import { type RegistroSincronizacion, registroSinBase } from "./registro.js";
import type { Cuenta } from "./sesion.js";

/** Cómo terminó la primera sincronización de este dispositivo con una cuenta de Google. */
export type ResultadoPrimeraConexion = "subido" | "bajado" | "iguales" | "combinado" | "conflicto";

/**
 * `primeraConexion` es el resultado para el evento `conectado` cuando este dispositivo nunca había
 * sincronizado con esta cuenta, o `null` si ya lo había hecho.
 */
export type AccionDeSincronizacion =
  /** Ya están al día: no se escribe en ningún lado, solo se guarda el registro. */
  | {
      tipo: "al-dia";
      registro: RegistroSincronizacion;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  /**
   * Subir `materias` a Google Drive. `modificado` es el del dispositivo, o `null` si no se conoce
   * (se usa el momento de la subida).
   */
  | {
      tipo: "subir";
      materias: readonly MateriaAprobada[];
      modificado: string | null;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  /** Aplicar en el dispositivo el progreso de Google Drive, que está en `version`. */
  | {
      tipo: "bajar";
      materias: MateriaAprobada[];
      version: string;
      modificado: string | null;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  /**
   * Los dos lados aportaron cambios distintos: aplicar `materias` en el dispositivo y subirlas.
   * `distintas` es cuántas materias diferían entre los dos lados.
   */
  | {
      tipo: "combinar";
      materias: MateriaAprobada[];
      distintas: number;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  /**
   * Una o más materias cambiaron de forma distinta en los dos lados: no se escribe progreso en
   * ningún lado. `registro` recuerda la cuenta sin base en una primera conexión, o es `null`.
   */
  | {
      tipo: "conflicto";
      conflictos: ConflictoMateria[];
      registro: RegistroSincronizacion | null;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  /**
   * El archivo de Google Drive no se puede leer: no se pisa. `registro` recuerda la cuenta sin
   * base en una primera conexión, o es `null`.
   */
  | { tipo: "problema"; problema: ProblemaArchivo; registro: RegistroSincronizacion | null };

export type EntradaDeSincronizacion = {
  /** El registro de localStorage, leído después de consultar Google Drive. */
  registro: RegistroSincronizacion | null;
  /** La cuenta de Google conectada. */
  cuenta: Cuenta;
  /** El progreso del dispositivo. */
  dispositivo: readonly MateriaAprobada[];
  /**
   * El archivo en Google Drive, o `null` si no existe. `contenido` es `null` si no se bajó (la
   * `version` era la última sincronizada) o si el archivo se borró antes de bajarlo.
   */
  enGoogleDrive: { version: string; contenido: string | null } | null;
};

export function decidirAccion({
  registro,
  cuenta,
  dispositivo,
  enGoogleDrive,
}: EntradaDeSincronizacion): AccionDeSincronizacion {
  // Dos preguntas distintas. `primeraVezConEstaCuenta`: este dispositivo nunca sincronizó con
  // esta cuenta (decide el evento `conectado`). `sinBase`: no hay base contra la cual combinar
  // (ADR 0003). Una primera conexión que quedó en conflicto recuerda la cuenta sin base: la
  // siguiente ya no es la primera vez con la cuenta, pero sigue sin base.
  const primeraVezConEstaCuenta = registro?.cuenta?.id !== cuenta.id;
  const sinBase = registro === null || registro.version === null || primeraVezConEstaCuenta;
  const modificadoLocal = primeraVezConEstaCuenta ? null : (registro?.modificado ?? null);
  const primeraConexion = (resultado: ResultadoPrimeraConexion) =>
    primeraVezConEstaCuenta ? resultado : null;

  if (enGoogleDrive !== null && !sinBase && enGoogleDrive.version === registro.version) {
    if (registro.cambiosPendientes && !mismoProgreso(dispositivo, registro.base)) {
      return {
        tipo: "subir",
        materias: dispositivo,
        modificado: modificadoLocal,
        primeraConexion: null,
      };
    }
    // Se guarda igual para refrescar los datos de la cuenta (foto/nombre) por si cambiaron.
    return {
      tipo: "al-dia",
      registro: { ...registro, cuenta, cambiosPendientes: false },
      primeraConexion: null,
    };
  }

  // Sin archivo en Google Drive (o borrado antes de bajarlo), subir no pisa nada. Si la `version`
  // cambió, el motor ya bajó el contenido.
  if (enGoogleDrive === null || enGoogleDrive.contenido === null) {
    return {
      tipo: "subir",
      materias: dispositivo,
      modificado: modificadoLocal,
      primeraConexion: primeraConexion("subido"),
    };
  }

  const archivoLeido = leerArchivo(enGoogleDrive.contenido);
  if ("problema" in archivoLeido) {
    return {
      tipo: "problema",
      problema: archivoLeido.problema,
      registro: primeraVezConEstaCuenta ? registroSinBase(cuenta, null) : null,
    };
  }

  const { archivo } = archivoLeido;

  // Google Drive cambió desde la última sincronización y el dispositivo no.
  if (!sinBase && !registro.cambiosPendientes) {
    return {
      tipo: "bajar",
      materias: archivo.materias,
      version: enGoogleDrive.version,
      modificado: archivo.modificado,
      primeraConexion: null,
    };
  }

  // Cambiaron los dos lados, o no hay base: se combina materia por materia contra la base, vacía
  // si no la hay (ADR 0003).
  const base = sinBase ? [] : registro.base;
  const { materias, conflictos } = combinarProgresos(base, dispositivo, archivo.materias);

  if (conflictos.length > 0) {
    return {
      tipo: "conflicto",
      conflictos,
      registro: primeraVezConEstaCuenta ? registroSinBase(cuenta, null) : null,
      primeraConexion: primeraConexion("conflicto"),
    };
  }

  if (mismoProgreso(dispositivo, archivo.materias)) {
    return {
      tipo: "al-dia",
      registro: {
        cuenta,
        version: enGoogleDrive.version,
        base: clonarMaterias(archivo.materias),
        cambiosPendientes: false,
        modificado: archivo.modificado ?? modificadoLocal,
      },
      primeraConexion: primeraConexion("iguales"),
    };
  }

  if (mismoProgreso(materias, archivo.materias)) {
    return {
      tipo: "bajar",
      materias,
      version: enGoogleDrive.version,
      modificado: archivo.modificado,
      primeraConexion: primeraConexion("bajado"),
    };
  }

  if (mismoProgreso(materias, dispositivo)) {
    return {
      tipo: "subir",
      materias,
      modificado: modificadoLocal,
      primeraConexion: primeraConexion("subido"),
    };
  }

  return {
    tipo: "combinar",
    materias,
    distintas: contarMateriasDistintas(dispositivo, archivo.materias),
    primeraConexion: primeraConexion("combinado"),
  };
}
