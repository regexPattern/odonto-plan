import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { type ProblemaArchivo, leerArchivo } from "./archivo.js";
import {
  clonarMaterias,
  combinarProgresos,
  contarMateriasDistintas,
  mismoProgreso,
} from "./combinar.js";
import { type RegistroSincronizacion, registroSinBase } from "./registro.js";
import type { Cuenta } from "./sesion.js";

export type ResultadoPrimeraConexion = "subido" | "bajado" | "iguales" | "combinado" | "conflicto";

export type AccionDeSincronizacion =
  | {
      tipo: "al-dia";
      registro: RegistroSincronizacion;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  | {
      tipo: "subir";
      materias: readonly MateriaAprobada[];
      modificado: string | null;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  | {
      tipo: "bajar";
      materias: MateriaAprobada[];
      version: string;
      modificado: string | null;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  | {
      tipo: "combinar";
      materias: MateriaAprobada[];
      distintas: number;
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  | {
      tipo: "conflicto";
      materias: MateriaAprobada[];
      registro: RegistroSincronizacion & { enConflicto: string[] };
      primeraConexion: ResultadoPrimeraConexion | null;
    }
  | { tipo: "problema"; problema: ProblemaArchivo; registro: RegistroSincronizacion | null };

export type EntradaDeSincronizacion = {
  registro: RegistroSincronizacion | null;
  cuenta: Cuenta;
  dispositivo: readonly MateriaAprobada[];
  enGoogleDrive: { version: string; contenido: string | null } | null;
};

export function decidirAccion({
  registro,
  cuenta,
  dispositivo,
  enGoogleDrive,
}: EntradaDeSincronizacion): AccionDeSincronizacion {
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
    return {
      tipo: "al-dia",
      registro: { ...registro, cuenta, cambiosPendientes: false },
      primeraConexion: null,
    };
  }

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

  if (!sinBase && !registro.cambiosPendientes) {
    return {
      tipo: "bajar",
      materias: archivo.materias,
      version: enGoogleDrive.version,
      modificado: archivo.modificado,
      primeraConexion: null,
    };
  }

  const base = sinBase ? [] : registro.base;
  const { materias, conflictos } = combinarProgresos(base, dispositivo, archivo.materias);

  if (conflictos.length > 0) {
    return {
      tipo: "conflicto",
      materias: [
        ...materias,
        ...dispositivo.filter((m) => conflictos.some((c) => c.codigo === m.codigo)),
      ],
      // La versión comparada será la base al resolver, por si Drive vuelve a cambiar.
      registro: {
        cuenta,
        version: enGoogleDrive.version,
        base: archivo.materias,
        enConflicto: conflictos.map((c) => c.codigo),
        cambiosPendientes: true,
        modificado: modificadoLocal,
      },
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
