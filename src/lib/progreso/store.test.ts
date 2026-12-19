import { describe, expect, it, vi } from "vitest";
import { PLAN } from "#lib/plan/index.js";
import { CLAVES } from "#lib/storage.js";
import { ERROR_AL_GUARDAR, StoreProgreso, type EventoAlmacen, type Almacen } from "./store.js";

const [primera, segunda] = PLAN.anios[0].materias;
const [dependiente] = PLAN.anios[1].materias;

function crearAlmacenCompartido(inicial?: unknown) {
  let valor: unknown = inicial ?? null;
  let permitirGuardar = true;
  const oyentes = new Set<{ origen: symbol; alCambiar: (evento: EventoAlmacen) => void }>();

  function emitir(origen: symbol | null, key: string | null) {
    for (const entrada of oyentes) {
      if (entrada.origen !== origen) entrada.alCambiar({ key });
    }
  }

  return {
    get guardado() {
      return valor;
    },
    set permitirGuardar(puede: boolean) {
      permitirGuardar = puede;
    },
    limpiarDesdeOtraPestana() {
      valor = null;
      emitir(null, null);
    },
    cambiarOtraClave(clave: string) {
      emitir(null, clave);
    },
    pestana(): Almacen {
      const id = Symbol("pestana");
      return {
        leer: () => valor,
        guardar: (nuevo) => {
          if (!permitirGuardar) return false;
          valor = structuredClone(nuevo);
          emitir(id, CLAVES.materiasAprobadas);
          return true;
        },
        escuchar: (alCambiar) => {
          const entrada = { origen: id, alCambiar };
          oyentes.add(entrada);
        },
      };
    },
  };
}

describe("StoreProgreso", () => {
  it("guarda y aplica al aprobar, cambiar la calificación, quitar la aprobación y reemplazar", () => {
    const almacen = crearAlmacenCompartido();
    const progreso = new StoreProgreso(almacen.pestana());
    progreso.cargar();

    expect(progreso.cambiarCalificacion(primera.codigo, 8)).toBeNull();
    expect(progreso.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 8 }]);
    expect(almacen.guardado).toEqual([{ codigo: primera.codigo, calificacion: 8 }]);

    expect(progreso.cambiarCalificacion(primera.codigo, 10)).toBeNull();
    expect(progreso.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 10 }]);
    expect(almacen.guardado).toEqual([{ codigo: primera.codigo, calificacion: 10 }]);

    expect(progreso.cambiarCalificacion(primera.codigo, null)).toBeNull();
    expect(progreso.aprobadas).toEqual([]);
    expect(almacen.guardado).toEqual([]);

    expect(progreso.reemplazar([{ codigo: segunda.codigo, calificacion: 7 }])).toBeNull();
    expect(progreso.aprobadas).toEqual([{ codigo: segunda.codigo, calificacion: 7 }]);
    expect(almacen.guardado).toEqual([{ codigo: segunda.codigo, calificacion: 7 }]);
  });

  it("no aplica cambios ni notifica si falla el guardado", () => {
    const almacen = crearAlmacenCompartido([{ codigo: primera.codigo, calificacion: 7 }]);
    const progreso = new StoreProgreso(almacen.pestana());
    progreso.cargar();

    const suscriptor = vi.fn();
    progreso.suscribir(suscriptor);
    almacen.permitirGuardar = false;

    expect(progreso.cambiarCalificacion(segunda.codigo, 9)).toBe(ERROR_AL_GUARDAR);
    expect(progreso.reemplazar([])).toBe(ERROR_AL_GUARDAR);
    expect(progreso.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 7 }]);
    expect(almacen.guardado).toEqual([{ codigo: primera.codigo, calificacion: 7 }]);
    expect(suscriptor).not.toHaveBeenCalled();
  });

  it("no guarda ni notifica si el cambio de calificación es inválido", () => {
    const almacen = crearAlmacenCompartido();
    const progreso = new StoreProgreso(almacen.pestana());
    progreso.cargar();

    const suscriptor = vi.fn();
    progreso.suscribir(suscriptor);

    expect(progreso.cambiarCalificacion(primera.codigo, 3)).toMatch(/entre 4 y 10/);
    expect(progreso.cambiarCalificacion(dependiente.codigo, 7)).toMatch(/correlativas/);
    expect(progreso.aprobadas).toEqual([]);
    expect(almacen.guardado).toBeNull();
    expect(suscriptor).not.toHaveBeenCalled();
  });

  it("notifica a los suscriptores en cambios locales y permite desuscribirse", () => {
    const almacen = crearAlmacenCompartido();
    const progreso = new StoreProgreso(almacen.pestana());
    const suscriptor = vi.fn();
    const desuscribir = progreso.suscribir(suscriptor);

    progreso.cargar();
    expect(suscriptor).not.toHaveBeenCalled();

    progreso.cambiarCalificacion(primera.codigo, 8);
    expect(suscriptor).toHaveBeenCalledTimes(1);
    expect(suscriptor).toHaveBeenLastCalledWith([{ codigo: primera.codigo, calificacion: 8 }]);

    progreso.reemplazar([{ codigo: segunda.codigo, calificacion: 6 }]);
    expect(suscriptor).toHaveBeenCalledTimes(2);
    expect(suscriptor).toHaveBeenLastCalledWith([{ codigo: segunda.codigo, calificacion: 6 }]);

    desuscribir();
    progreso.cambiarCalificacion(segunda.codigo, null);
    expect(suscriptor).toHaveBeenCalledTimes(2);
  });

  it("permite reemplazar sin notificar a los suscriptores cuando el cambio viene de afuera", () => {
    const almacen = crearAlmacenCompartido();
    const progreso = new StoreProgreso(almacen.pestana());
    progreso.cargar();

    const suscriptor = vi.fn();
    progreso.suscribir(suscriptor);

    expect(
      progreso.reemplazar([{ codigo: primera.codigo, calificacion: 9 }], { notificar: false }),
    ).toBeNull();
    expect(progreso.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 9 }]);
    expect(almacen.guardado).toEqual([{ codigo: primera.codigo, calificacion: 9 }]);
    expect(suscriptor).not.toHaveBeenCalled();
  });

  it("recarga el progreso cuando otra pestaña lo cambia, sin notificar como cambio local", () => {
    const almacen = crearAlmacenCompartido();
    const pestanaA = new StoreProgreso(almacen.pestana());
    const pestanaB = new StoreProgreso(almacen.pestana());
    pestanaA.cargar();
    pestanaB.cargar();

    const suscriptorA = vi.fn();
    const suscriptorB = vi.fn();
    pestanaA.suscribir(suscriptorA);
    pestanaB.suscribir(suscriptorB);

    pestanaA.cambiarCalificacion(primera.codigo, 8);

    expect(suscriptorA).toHaveBeenCalledTimes(1);
    expect(pestanaB.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 8 }]);
    expect(suscriptorB).not.toHaveBeenCalled();

    // La segunda pestaña aprueba otra materia sin borrar lo que guardó la primera.
    pestanaB.cambiarCalificacion(segunda.codigo, 9);

    expect(suscriptorB).toHaveBeenCalledTimes(1);
    expect(suscriptorA).toHaveBeenCalledTimes(1);
    expect(pestanaA.aprobadas).toEqual([
      { codigo: primera.codigo, calificacion: 8 },
      { codigo: segunda.codigo, calificacion: 9 },
    ]);
    expect(pestanaB.aprobadas).toEqual(pestanaA.aprobadas);
  });

  it("ignora eventos de otras claves y recarga cuando otra pestaña limpia el almacenamiento", () => {
    const almacen = crearAlmacenCompartido([{ codigo: primera.codigo, calificacion: 7 }]);
    const progreso = new StoreProgreso(almacen.pestana());
    progreso.cargar();

    const suscriptor = vi.fn();
    progreso.suscribir(suscriptor);

    almacen.cambiarOtraClave(CLAVES.paleta);
    expect(progreso.aprobadas).toEqual([{ codigo: primera.codigo, calificacion: 7 }]);
    expect(suscriptor).not.toHaveBeenCalled();

    almacen.limpiarDesdeOtraPestana();
    expect(progreso.aprobadas).toEqual([]);
    expect(suscriptor).not.toHaveBeenCalled();
  });
});
