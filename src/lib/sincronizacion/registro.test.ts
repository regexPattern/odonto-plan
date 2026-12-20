import { describe, expect, it } from "vitest";
import { PLAN } from "#lib/plan/index.js";
import { normalizarRegistro, type RegistroSincronizacion } from "./registro.js";
import type { Cuenta } from "./sesion.js";

const CARLOS: Cuenta = {
  id: "google-sub-carlos",
  nombre: "Carlos Castillo",
  email: "carlos@example.com",
  foto: null,
};

const [QUIMICA, MATEMATICA] = PLAN.anios[0].materias.map(({ codigo }) => codigo);

const VALIDO: RegistroSincronizacion = {
  cuenta: CARLOS,
  version: "107",
  base: [{ codigo: QUIMICA, calificacion: 8 }],
  cambiosPendientes: true,
  modificado: "2026-12-19T12:00:00.000Z",
};

describe("normalizarRegistro", () => {
  it.each<{ caso: string; datos: unknown; registro: RegistroSincronizacion | null }>([
    { caso: "un registro válido queda igual", datos: VALIDO, registro: VALIDO },
    {
      caso: "sin base se descarta la versión, para combinar contra base vacía",
      datos: { ...VALIDO, base: undefined },
      registro: { ...VALIDO, version: null, base: [] },
    },
    {
      caso: "sin versión se descarta la base",
      datos: { ...VALIDO, version: null },
      registro: { ...VALIDO, version: null, base: [] },
    },
    {
      caso: "la base descarta materias desconocidas y calificaciones inválidas",
      datos: {
        ...VALIDO,
        base: [
          { codigo: QUIMICA, calificacion: 8 },
          { codigo: "NO-EXISTE", calificacion: 7 },
          { codigo: MATEMATICA, calificacion: 3 },
          "basura",
        ],
      },
      registro: VALIDO,
    },
    {
      caso: "una cuenta inválida queda sin cuenta",
      datos: { ...VALIDO, cuenta: { id: "google-sub-carlos" } },
      registro: { ...VALIDO, cuenta: null },
    },
    {
      caso: "campos de otro tipo toman su valor por defecto",
      datos: { ...VALIDO, cambiosPendientes: "sí", modificado: 42 },
      registro: { ...VALIDO, cambiosPendientes: false, modificado: null },
    },
    {
      caso: "conserva los códigos válidos de enConflicto",
      datos: { ...VALIDO, enConflicto: [QUIMICA, MATEMATICA] },
      registro: { ...VALIDO, enConflicto: [QUIMICA, MATEMATICA] },
    },
    {
      caso: "enConflicto descarta códigos desconocidos, valores no textuales y duplicados",
      datos: { ...VALIDO, enConflicto: [QUIMICA, "NO-EXISTE", 42, null, QUIMICA, MATEMATICA] },
      registro: { ...VALIDO, enConflicto: [QUIMICA, MATEMATICA] },
    },
    {
      caso: "enConflicto vacío se omite",
      datos: { ...VALIDO, enConflicto: [] },
      registro: VALIDO,
    },
    {
      caso: "enConflicto con solo valores inválidos se omite",
      datos: { ...VALIDO, enConflicto: ["NO-EXISTE", 42] },
      registro: VALIDO,
    },
    {
      caso: "sin versión se omite enConflicto",
      datos: { ...VALIDO, version: null, enConflicto: [QUIMICA] },
      registro: { ...VALIDO, version: null, base: [] },
    },
    {
      caso: "sin base se omite enConflicto",
      datos: { ...VALIDO, base: undefined, enConflicto: [QUIMICA] },
      registro: { ...VALIDO, version: null, base: [] },
    },
    { caso: "null no es un registro", datos: null, registro: null },
    { caso: "un texto no es un registro", datos: "registro", registro: null },
    { caso: "una lista no es un registro", datos: [VALIDO], registro: null },
  ])("$caso", ({ datos, registro }) => {
    expect(normalizarRegistro(datos)).toStrictEqual(registro);
  });
});
