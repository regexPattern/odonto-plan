import { describe, expect, it } from "vitest";
import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { PLAN } from "#lib/plan/index.js";
import {
  type AccionDeSincronizacion,
  decidirAccion,
  type EntradaDeSincronizacion,
} from "./accion.js";
import { FORMATO_ARCHIVO } from "./archivo.js";
import { type RegistroSincronizacion, registroSinBase } from "./registro.js";
import type { Cuenta } from "./sesion.js";

const ANA: Cuenta = {
  id: "google-sub-ana",
  nombre: "Ana Pérez",
  email: "ana@example.com",
  foto: null,
};

const JUAN: Cuenta = {
  id: "google-sub-juan",
  nombre: "Juan Gómez",
  email: "juan@example.com",
  foto: null,
};

const [A, B, C] = PLAN.anios[0].materias.map(({ codigo }) => codigo);
const m = (codigo: string, calificacion: number): MateriaAprobada => ({ codigo, calificacion });

const MODIFICADO_DISPOSITIVO = "2026-12-19T12:00:00.000Z";
const MODIFICADO_GOOGLE_DRIVE = "2026-12-18T09:00:00.000Z";

const sincronizado = (
  base: MateriaAprobada[],
  cambios: Partial<RegistroSincronizacion> = {},
): RegistroSincronizacion => ({
  cuenta: ANA,
  version: "107",
  base,
  cambiosPendientes: false,
  modificado: MODIFICADO_DISPOSITIVO,
  ...cambios,
});

const archivo = (
  materias: unknown[],
  {
    version = "110",
    modificado = MODIFICADO_GOOGLE_DRIVE,
  }: {
    version?: string;
    modificado?: string | null;
  } = {},
) => ({
  version,
  contenido: JSON.stringify({ formato: FORMATO_ARCHIVO, modificado, materias }),
});

type Caso = {
  caso: string;
  registro: RegistroSincronizacion | null;
  dispositivo: MateriaAprobada[];
  enGoogleDrive: EntradaDeSincronizacion["enGoogleDrive"];
  accion: AccionDeSincronizacion;
};

const decidir = ({ registro, dispositivo, enGoogleDrive }: Caso) =>
  decidirAccion({ registro, cuenta: ANA, dispositivo, enGoogleDrive });

describe("decidirAccion", () => {
  describe("sin archivo en Google Drive", () => {
    it.each<Caso>([
      {
        caso: "en la primera conexión sube el progreso del dispositivo (subido)",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: null,
        accion: { tipo: "subir", materias: [m(A, 8)], modificado: null, primeraConexion: "subido" },
      },
      {
        caso: "con base, el archivo se borró: sube el progreso del dispositivo",
        registro: sincronizado([m(A, 7)]),
        dispositivo: [m(A, 7)],
        enGoogleDrive: null,
        accion: {
          tipo: "subir",
          materias: [m(A, 7)],
          modificado: MODIFICADO_DISPOSITIVO,
          primeraConexion: null,
        },
      },
      {
        caso: "con base, el archivo se borró antes de bajarlo: sube el progreso del dispositivo",
        registro: sincronizado([m(A, 7)]),
        dispositivo: [m(A, 7)],
        enGoogleDrive: { version: "110", contenido: null },
        accion: {
          tipo: "subir",
          materias: [m(A, 7)],
          modificado: MODIFICADO_DISPOSITIVO,
          primeraConexion: null,
        },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });

  describe("Google Drive sigue en la última version sincronizada", () => {
    it.each<Caso>([
      {
        caso: "sin cambios pendientes queda al día y refresca los datos de la cuenta",
        registro: sincronizado([m(A, 7)], { cuenta: { ...ANA, nombre: "Ana" } }),
        dispositivo: [m(A, 7)],
        enGoogleDrive: { version: "107", contenido: null },
        accion: { tipo: "al-dia", registro: sincronizado([m(A, 7)]), primeraConexion: null },
      },
      {
        caso: "con cambios pendientes sube el progreso del dispositivo",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 7), m(B, 9)],
        enGoogleDrive: { version: "107", contenido: null },
        accion: {
          tipo: "subir",
          materias: [m(A, 7), m(B, 9)],
          modificado: MODIFICADO_DISPOSITIVO,
          primeraConexion: null,
        },
      },
      {
        caso: "con cambios pendientes que volvieron a la base queda al día sin subir",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 7)],
        enGoogleDrive: { version: "107", contenido: null },
        accion: { tipo: "al-dia", registro: sincronizado([m(A, 7)]), primeraConexion: null },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });

  describe("Google Drive cambió desde la última sincronización", () => {
    it.each<Caso>([
      {
        caso: "sin cambios pendientes baja el progreso de Google Drive",
        registro: sincronizado([m(A, 7)]),
        dispositivo: [m(A, 7)],
        enGoogleDrive: archivo([m(A, 7), m(B, 8)]),
        accion: {
          tipo: "bajar",
          materias: [m(A, 7), m(B, 8)],
          version: "110",
          modificado: MODIFICADO_GOOGLE_DRIVE,
          primeraConexion: null,
        },
      },
      {
        caso: "al bajar descarta las materias desconocidas y las calificaciones inválidas",
        registro: sincronizado([m(A, 7)]),
        dispositivo: [m(A, 7)],
        enGoogleDrive: archivo([m(A, 8), m("NO-EXISTE", 7), m(B, 3), "basura"]),
        accion: {
          tipo: "bajar",
          materias: [m(A, 8)],
          version: "110",
          modificado: MODIFICADO_GOOGLE_DRIVE,
          primeraConexion: null,
        },
      },
      {
        caso: "con cambios pendientes en materias distintas combina los dos lados",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 7), m(B, 8)],
        enGoogleDrive: archivo([m(A, 7), m(C, 9)]),
        accion: {
          tipo: "combinar",
          materias: [m(A, 7), m(B, 8), m(C, 9)],
          distintas: 2,
          primeraConexion: null,
        },
      },
      {
        caso: "si solo cambió el dispositivo respecto de la base sube su progreso",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 9)],
        enGoogleDrive: archivo([m(A, 7)]),
        accion: {
          tipo: "subir",
          materias: [m(A, 9)],
          modificado: MODIFICADO_DISPOSITIVO,
          primeraConexion: null,
        },
      },
      {
        caso: "con cambios pendientes que volvieron a la base baja el progreso de Google Drive",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 7)],
        enGoogleDrive: archivo([m(A, 7), m(B, 8)]),
        accion: {
          tipo: "bajar",
          materias: [m(A, 7), m(B, 8)],
          version: "110",
          modificado: MODIFICADO_GOOGLE_DRIVE,
          primeraConexion: null,
        },
      },
      {
        caso: "con cambios pendientes iguales a Google Drive queda al día en la nueva version",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 9)],
        enGoogleDrive: archivo([m(A, 9)]),
        accion: {
          tipo: "al-dia",
          registro: sincronizado([m(A, 9)], {
            version: "110",
            modificado: MODIFICADO_GOOGLE_DRIVE,
          }),
          primeraConexion: null,
        },
      },
      {
        caso: "con la misma materia cambiada de forma distinta en los dos lados es conflicto",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 9)],
        enGoogleDrive: archivo([m(A, 8)]),
        accion: {
          tipo: "conflicto",
          materias: [m(A, 9)],
          registro: {
            ...sincronizado([m(A, 8)]),
            version: "110",
            cambiosPendientes: true,
            enConflicto: [A],
            modificado: MODIFICADO_DISPOSITIVO,
          },
          primeraConexion: null,
        },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });

  describe("primera conexión con la cuenta", () => {
    it.each<Caso>([
      {
        caso: "con Google Drive vacío sube el progreso del dispositivo (subido)",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([]),
        accion: { tipo: "subir", materias: [m(A, 8)], modificado: null, primeraConexion: "subido" },
      },
      {
        caso: "con el dispositivo vacío baja el progreso de Google Drive (bajado)",
        registro: null,
        dispositivo: [],
        enGoogleDrive: archivo([m(A, 8)]),
        accion: {
          tipo: "bajar",
          materias: [m(A, 8)],
          version: "110",
          modificado: MODIFICADO_GOOGLE_DRIVE,
          primeraConexion: "bajado",
        },
      },
      {
        caso: "con los dos lados iguales guarda la version de Google Drive sin escribir (iguales)",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(A, 8)]),
        accion: {
          tipo: "al-dia",
          registro: sincronizado([m(A, 8)], {
            version: "110",
            modificado: MODIFICADO_GOOGLE_DRIVE,
          }),
          primeraConexion: "iguales",
        },
      },
      {
        caso: "suma las materias de cada lado contra una base vacía (combinado)",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(B, 9)]),
        accion: {
          tipo: "combinar",
          materias: [m(A, 8), m(B, 9)],
          distintas: 2,
          primeraConexion: "combinado",
        },
      },
      {
        caso: "ante un conflicto recuerda la versión comparada (conflicto)",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(A, 9)]),
        accion: {
          tipo: "conflicto",
          materias: [m(A, 8)],
          registro: {
            ...sincronizado([m(A, 9)]),
            version: "110",
            cambiosPendientes: true,
            enConflicto: [A],
            modificado: null,
          },
          primeraConexion: "conflicto",
        },
      },
      {
        caso: "con otra cuenta de Google combina contra una base vacía aunque coincida la version",
        registro: sincronizado([m(A, 7)], { cuenta: JUAN }),
        dispositivo: [m(A, 7)],
        enGoogleDrive: archivo([m(B, 9)], { version: "107" }),
        accion: {
          tipo: "combinar",
          materias: [m(A, 7), m(B, 9)],
          distintas: 2,
          primeraConexion: "combinado",
        },
      },
      {
        caso: "con otra cuenta de Google no usa el modificado de la cuenta anterior",
        registro: sincronizado([m(A, 7)], { cuenta: JUAN }),
        dispositivo: [m(A, 7)],
        enGoogleDrive: null,
        accion: { tipo: "subir", materias: [m(A, 7)], modificado: null, primeraConexion: "subido" },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });

  describe("cuenta que ya conectó pero quedó sin base", () => {
    it.each<Caso>([
      {
        caso: "combina contra una base vacía sin repetir el evento de conexión",
        registro: registroSinBase(ANA, MODIFICADO_DISPOSITIVO),
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(B, 9)]),
        accion: {
          tipo: "combinar",
          materias: [m(A, 8), m(B, 9)],
          distintas: 2,
          primeraConexion: null,
        },
      },
      {
        caso: "con los dos lados iguales y el archivo sin modificado conserva el del dispositivo",
        registro: registroSinBase(ANA, MODIFICADO_DISPOSITIVO),
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(A, 8)], { modificado: null }),
        accion: {
          tipo: "al-dia",
          registro: sincronizado([m(A, 8)], { version: "110" }),
          primeraConexion: null,
        },
      },
      {
        caso: "conserva la fecha local si el conflicto sigue",
        registro: registroSinBase(ANA, MODIFICADO_DISPOSITIVO),
        dispositivo: [m(A, 8)],
        enGoogleDrive: archivo([m(A, 9)]),
        accion: {
          tipo: "conflicto",
          materias: [m(A, 8)],
          registro: {
            ...sincronizado([m(A, 9)]),
            version: "110",
            cambiosPendientes: true,
            enConflicto: [A],
            modificado: MODIFICADO_DISPOSITIVO,
          },
          primeraConexion: null,
        },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });

  describe("archivo de Google Drive que no se puede leer", () => {
    it.each<Caso>([
      {
        caso: "un formato más nuevo en la primera conexión recuerda la cuenta sin base",
        registro: null,
        dispositivo: [m(A, 8)],
        enGoogleDrive: {
          version: "110",
          contenido: JSON.stringify({ formato: FORMATO_ARCHIVO + 1, materias: [] }),
        },
        accion: {
          tipo: "problema",
          problema: "formato-nuevo",
          registro: registroSinBase(ANA, null),
        },
      },
      {
        caso: "un archivo que no es JSON con base no toca el registro",
        registro: sincronizado([m(A, 7)], { cambiosPendientes: true }),
        dispositivo: [m(A, 8)],
        enGoogleDrive: { version: "110", contenido: "no es JSON" },
        accion: { tipo: "problema", problema: "archivo-ilegible", registro: null },
      },
      {
        caso: "un archivo sin materias es ilegible",
        registro: sincronizado([m(A, 7)]),
        dispositivo: [m(A, 7)],
        enGoogleDrive: {
          version: "110",
          contenido: JSON.stringify({ formato: FORMATO_ARCHIVO, modificado: null, materias: {} }),
        },
        accion: { tipo: "problema", problema: "archivo-ilegible", registro: null },
      },
    ])("$caso", (caso) => {
      expect(decidir(caso)).toEqual(caso.accion);
    });
  });
});
