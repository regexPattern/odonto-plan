import { describe, expect, it } from "vitest";
import { esCalificacionAprobada, validarCambioCalificacion } from "./calificacion.js";

const correlatividades = { B: ["A"], C: ["B"] };
const validar = (codigo: string, calificacion: number, aprobadas: string[]) =>
  validarCambioCalificacion(codigo, calificacion, new Set(aprobadas), correlatividades);

describe("esCalificacionAprobada", () => {
  it.each([4, 7, 10])("aprueba %d", (n) => expect(esCalificacionAprobada(n)).toBe(true));
  it.each([0, 3, 11, 4.5, "7", null])("no aprueba %j", (n) =>
    expect(esCalificacionAprobada(n)).toBe(false),
  );
});

describe("validarCambioCalificacion", () => {
  it("rechaza valores fuera de rango o no enteros", () => {
    expect(validar("A", -1, [])).toMatch(/entre 0 y 10/);
    expect(validar("A", 11, [])).toMatch(/entre 0 y 10/);
    expect(validar("A", 5.5, [])).toMatch(/entre 0 y 10/);
  });

  it("no aprueba sin las correlativas", () => {
    expect(validar("B", 7, [])).toMatch(/correlativas/);
    expect(validar("B", 7, ["A"])).toBeNull();
  });

  it("no desaprueba si una aprobada depende de ella", () => {
    expect(validar("A", 0, ["A", "B"])).toMatch(/dependen/);
    expect(validar("B", 0, ["A", "B"])).toBeNull();
  });
});
