import { describe, expect, it } from "vitest";
import { esElectiva, MATERIAS, PLAN, type Plan } from "./index.js";
import {
  calcularProgreso,
  ELECTIVAS_REQUERIDAS,
  estadoMateria,
  indiceAnioActual,
  normalizarAprobadas,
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
  const INDICE = { primero: 0, segundo: 1, cuarto: 3, quinto: 4, sexto: 5 };
  const hastaCuarto = PLAN.anios.slice(0, 4).flatMap(({ materias }) => materias);
  const salvo = (...codigos: string[]) =>
    aprobar(hastaCuarto.filter(({ codigo }) => !codigos.includes(codigo)));

  it("sin materias aprobadas es el 1er año", () => {
    expect(indiceAnioActual([])).toBe(INDICE.primero);
  });

  it("al terminar el CBC es el 2do año, aunque haya materias de 4to desbloqueadas", () => {
    expect(indiceAnioActual(aprobar(PLAN.anios[0].materias))).toBe(INDICE.segundo);
  });

  it("una materia que no bloquea nada no retiene", () => {
    expect(indiceAnioActual(salvo("N305"))).toBe(INDICE.quinto);
  });

  it("retiene una materia que bloquea al año siguiente, no una que bloquea a uno posterior", () => {
    // N100 (2do) solo es correlativa de N306 (4to); N306 es correlativa de N409 (5to).
    expect(indiceAnioActual(salvo("N100", "N306"))).toBe(INDICE.cuarto);

    const plan = {
      anios: [
        { descripcion: "1", materias: [{ codigo: "A" }, { codigo: "B" }] },
        { descripcion: "2", materias: [{ codigo: "C" }] },
        { descripcion: "3", materias: [{ codigo: "D" }] },
      ],
      correlatividades: { C: ["A"], D: ["B"] },
    } as unknown as Plan;
    expect(indiceAnioActual(aprobar([{ codigo: "B" }]), plan)).toBe(0);
    expect(indiceAnioActual(aprobar([{ codigo: "A" }]), plan)).toBe(2);
  });

  it("con todas las obligatorias aprobadas es el 6to año: las electivas no son un año", () => {
    expect(indiceAnioActual(aprobar(obligatorias))).toBe(INDICE.sexto);
  });
});

describe("estadoMateria", () => {
  const correlatividades = { B: ["A"], C: ["A", "B"] };
  const estado = (codigo: string, aprobadas: string[]) =>
    estadoMateria(codigo, new Set(aprobadas), correlatividades);

  it("marca aprobada la materia aprobada, tenga o no correlativas", () => {
    expect(estado("B", ["B"])).toBe("aprobada");
  });

  it("desbloquea una materia sin correlativas o con todas aprobadas", () => {
    expect(estado("A", [])).toBe("desbloqueada");
    expect(estado("C", ["A", "B"])).toBe("desbloqueada");
  });

  it("bloquea una materia con alguna correlativa sin aprobar", () => {
    expect(estado("C", ["A"])).toBe("bloqueada");
  });
});

describe("normalizarAprobadas", () => {
  const [primera, segunda] = MATERIAS;

  it("descarta lo que no es una materia del plan con calificación válida", () => {
    expect(
      normalizarAprobadas([
        { codigo: primera.codigo, calificacion: 7 },
        { codigo: "NO-EXISTE", calificacion: 7 },
        { codigo: segunda.codigo, calificacion: 3 },
        { codigo: segunda.codigo },
        null,
        "texto",
      ]),
    ).toEqual([{ codigo: primera.codigo, calificacion: 7 }]);
  });

  it("deja una sola entrada por materia: la última", () => {
    expect(
      normalizarAprobadas([
        { codigo: primera.codigo, calificacion: 5 },
        { codigo: primera.codigo, calificacion: 9 },
      ]),
    ).toEqual([{ codigo: primera.codigo, calificacion: 9 }]);
  });

  it("devuelve una lista vacía si los datos no son una lista", () => {
    expect(normalizarAprobadas({ codigo: primera.codigo })).toEqual([]);
    expect(normalizarAprobadas(null)).toEqual([]);
  });
});
