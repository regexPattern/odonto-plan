import { describe, expect, it } from "vitest";
import { esElectiva, MATERIAS, PLAN } from "./index.js";
import {
  calcularProgreso,
  ELECTIVAS_REQUERIDAS,
  indiceAnioActual,
  TOTAL_MATERIAS,
  TOTAL_OBLIGATORIAS,
} from "./progreso.js";

const aprobar = (materias: readonly { codigo: string }[]) =>
  materias.map(({ codigo }) => ({ codigo, calificacion: 7 }));

const obligatorias = MATERIAS.filter((m) => !esElectiva(m));
const electivas = MATERIAS.filter(esElectiva);

describe("calcularProgreso", () => {
  it("cuenta las obligatorias y solo las electivas requeridas", () => {
    expect(TOTAL_OBLIGATORIAS).toBe(53);
    expect(TOTAL_MATERIAS).toBe(TOTAL_OBLIGATORIAS + ELECTIVAS_REQUERIDAS);
    expect(calcularProgreso([])).toEqual({
      obligatoriasAprobadas: 0,
      electivasAprobadas: 0,
      aprobadas: 0,
      porcentaje: 0,
      completa: false,
    });
  });

  it("las electivas extra no suman", () => {
    const progreso = calcularProgreso(aprobar(electivas));
    expect(progreso.electivasAprobadas).toBe(ELECTIVAS_REQUERIDAS);
    expect(progreso.aprobadas).toBe(ELECTIVAS_REQUERIDAS);
  });

  it("completa con todas las obligatorias y las electivas requeridas", () => {
    const casi = aprobar([...obligatorias, ...electivas.slice(0, ELECTIVAS_REQUERIDAS - 1)]);
    expect(calcularProgreso(casi).completa).toBe(false);
    const todas = aprobar([...obligatorias, ...electivas.slice(0, ELECTIVAS_REQUERIDAS)]);
    expect(calcularProgreso(todas)).toMatchObject({ porcentaje: 100, completa: true });
  });
});

describe("indiceAnioActual", () => {
  it("es el primer año con obligatorias sin aprobar", () => {
    expect(indiceAnioActual([])).toBe(0);
    expect(indiceAnioActual(aprobar(PLAN.anios[0].materias))).toBe(1);
  });

  it("con todas las obligatorias aprobadas va a la columna de electivas", () => {
    expect(indiceAnioActual(aprobar(obligatorias))).toBe(PLAN.anios.length - 1);
  });
});
