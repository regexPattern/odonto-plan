import { describe, expect, it } from "vitest";
import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { combinarProgresos, type ConflictoMateria } from "./combinar.js";

const m = (codigo: string, calificacion: number): MateriaAprobada => ({ codigo, calificacion });
const una = (calificacion: number | null): MateriaAprobada[] =>
  calificacion === null ? [] : [m("A", calificacion)];

describe("combinarProgresos", () => {
  it.each<{
    caso: string;
    base: number | null;
    dispositivo: number | null;
    drive: number | null;
    resultado: number | null;
    conflicto: ConflictoMateria | null;
  }>([
    {
      caso: "sin aprobar en los tres lados",
      base: null,
      dispositivo: null,
      drive: null,
      resultado: null,
      conflicto: null,
    },
    {
      caso: "aprobada sin cambios en ambos lados",
      base: 7,
      dispositivo: 7,
      drive: 7,
      resultado: 7,
      conflicto: null,
    },
    {
      caso: "aprobada solo en el dispositivo",
      base: null,
      dispositivo: 8,
      drive: null,
      resultado: 8,
      conflicto: null,
    },
    {
      caso: "aprobada solo en Google Drive",
      base: null,
      dispositivo: null,
      drive: 9,
      resultado: 9,
      conflicto: null,
    },
    {
      caso: "aprobada en ambos lados con la misma calificación",
      base: null,
      dispositivo: 8,
      drive: 8,
      resultado: 8,
      conflicto: null,
    },
    {
      caso: "aprobada en ambos lados con distinta calificación (conflicto)",
      base: null,
      dispositivo: 8,
      drive: 9,
      resultado: null,
      conflicto: { codigo: "A", dispositivo: 8, drive: 9 },
    },
    {
      caso: "calificación cambiada solo en el dispositivo",
      base: 7,
      dispositivo: 9,
      drive: 7,
      resultado: 9,
      conflicto: null,
    },
    {
      caso: "calificación cambiada solo en Google Drive",
      base: 7,
      dispositivo: 7,
      drive: 10,
      resultado: 10,
      conflicto: null,
    },
    {
      caso: "calificación cambiada en ambos lados al mismo valor",
      base: 7,
      dispositivo: 9,
      drive: 9,
      resultado: 9,
      conflicto: null,
    },
    {
      caso: "calificación cambiada en ambos lados a distinto valor (conflicto)",
      base: 7,
      dispositivo: 8,
      drive: 10,
      resultado: null,
      conflicto: { codigo: "A", dispositivo: 8, drive: 10 },
    },
    {
      caso: "aprobación quitada solo en el dispositivo",
      base: 7,
      dispositivo: null,
      drive: 7,
      resultado: null,
      conflicto: null,
    },
    {
      caso: "aprobación quitada solo en Google Drive",
      base: 7,
      dispositivo: 7,
      drive: null,
      resultado: null,
      conflicto: null,
    },
    {
      caso: "aprobación quitada en ambos lados",
      base: 7,
      dispositivo: null,
      drive: null,
      resultado: null,
      conflicto: null,
    },
    {
      caso: "calificación cambiada en el dispositivo y aprobación quitada en Google Drive (conflicto)",
      base: 7,
      dispositivo: 9,
      drive: null,
      resultado: null,
      conflicto: { codigo: "A", dispositivo: 9, drive: null },
    },
    {
      caso: "aprobación quitada en el dispositivo y calificación cambiada en Google Drive (conflicto)",
      base: 7,
      dispositivo: null,
      drive: 9,
      resultado: null,
      conflicto: { codigo: "A", dispositivo: null, drive: 9 },
    },
  ])("$caso", ({ base, dispositivo, drive, resultado, conflicto }) => {
    expect(combinarProgresos(una(base), una(dispositivo), una(drive))).toEqual({
      materias: una(resultado),
      conflictos: conflicto ? [conflicto] : [],
    });
  });

  it("en la primera conexión (base vacía) suma las materias de cada lado y solo marca conflicto en las de distinta calificación", () => {
    const resultado = combinarProgresos(
      [],
      [m("A", 7), m("B", 8), m("C", 6)],
      [m("B", 8), m("C", 9), m("D", 10)],
    );

    expect(resultado.materias).toEqual([m("A", 7), m("B", 8), m("D", 10)]);
    expect(resultado.conflictos).toEqual([{ codigo: "C", dispositivo: 6, drive: 9 }]);
  });

  it("combina cambios distintos de varios tipos en la misma sincronización", () => {
    const base = [m("A", 7), m("B", 6), m("C", 8), m("D", 5)];
    // Dispositivo: cambia A a 9, quita B, aprueba E con 7, cambia D a 6.
    const dispositivo = [m("A", 9), m("C", 8), m("D", 6), m("E", 7)];
    // Google Drive: quita C, aprueba F con 10, quita D (conflicto con dispositivo).
    const drive = [m("A", 7), m("B", 6), m("F", 10)];

    const resultado = combinarProgresos(base, dispositivo, drive);

    expect(resultado.materias).toEqual([m("A", 9), m("E", 7), m("F", 10)]);
    expect(resultado.conflictos).toEqual([{ codigo: "D", dispositivo: 6, drive: null }]);
  });
});
