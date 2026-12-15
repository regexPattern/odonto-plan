import { describe, expect, it } from "vitest";
import { esCalificacion, validarCambioCalificacion } from "./calificacion.js";

const correlatividades = { B: ["A"], C: ["B"] };
const validar = (codigo: string, calificacion: number | null, aprobadas: string[]) =>
  validarCambioCalificacion(codigo, calificacion, new Set(aprobadas), correlatividades);

describe("esCalificacion", () => {
  it.each([4, 7, 10])("acepta %d", (n) => expect(esCalificacion(n)).toBe(true));
  it.each([0, 3, 11, 4.5, "7", null])("rechaza %j", (n) => expect(esCalificacion(n)).toBe(false));
});

describe("validarCambioCalificacion", () => {
  it("rechaza calificaciones fuera de rango o no enteras", () => {
    expect(validar("A", 3, [])).toMatch(/entre 4 y 10/);
    expect(validar("A", 0, [])).toMatch(/entre 4 y 10/);
    expect(validar("A", 11, [])).toMatch(/entre 4 y 10/);
    expect(validar("A", 5.5, [])).toMatch(/entre 4 y 10/);
  });

  it("no aprueba sin las correlativas", () => {
    expect(validar("B", 7, [])).toMatch(/correlativas/);
    expect(validar("B", 7, ["A"])).toBeNull();
  });

  it("no quita la aprobación si una dependiente está aprobada", () => {
    expect(validar("A", null, ["A", "B"])).toMatch(/quitar la aprobación/);
    expect(validar("B", null, ["A", "B"])).toBeNull();
  });
});
