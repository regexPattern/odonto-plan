import { validarCambioCalificacion, type MateriaAprobada } from "#lib/plan/calificacion.js";
import { normalizarAprobadas } from "#lib/plan/progreso.js";
import { CLAVES, guardarJson, leerJson } from "#lib/storage.js";

export const ERROR_AL_GUARDAR = "No se pudo guardar en este dispositivo. No se aplicaron cambios.";

export type Suscriptor = (aprobadas: readonly MateriaAprobada[]) => void;

export type EventoAlmacen = {
  readonly key: string | null;
};

export type Almacen = {
  leer(): unknown;
  guardar(valor: readonly MateriaAprobada[]): boolean;
  escuchar?(alCambiar: (evento: EventoAlmacen) => void): void;
};

export type OpcionesReemplazo = {
  notificar?: boolean;
};

export const almacenNavegador: Almacen = {
  leer: () => leerJson(CLAVES.materiasAprobadas),
  guardar: (valor) => guardarJson(CLAVES.materiasAprobadas, valor),
  escuchar(alCambiar) {
    if (typeof window === "undefined") return;
    window.addEventListener("storage", (evento) => {
      try {
        if (evento.storageArea && evento.storageArea !== localStorage) return;
      } catch {
        return;
      }
      alCambiar(evento);
    });
  },
};

/**
 * La operación de progreso: la única vía para cambiarlo. Guarda antes de aplicar,
 * notifica a los suscriptores cada cambio local y recarga lo que guarda otra pestaña.
 */
export class StoreProgreso {
  #almacen: Almacen;
  #alActualizar?: Suscriptor;
  #aprobadas: readonly MateriaAprobada[] = [];
  #suscriptores = new Set<Suscriptor>();
  #escuchando = false;

  constructor(almacen: Almacen, alActualizar?: Suscriptor) {
    this.#almacen = almacen;
    this.#alActualizar = alActualizar;
  }

  get aprobadas(): readonly MateriaAprobada[] {
    return this.#aprobadas;
  }

  cargar() {
    this.#aplicar(normalizarAprobadas(this.#almacen.leer()));
    if (this.#escuchando) return;
    this.#escuchando = true;
    this.#almacen.escuchar?.(this.#alEventoAlmacen);
  }

  suscribir(suscriptor: Suscriptor): () => void {
    this.#suscriptores.add(suscriptor);
    return () => {
      this.#suscriptores.delete(suscriptor);
    };
  }

  cambiarCalificacion(codigo: string, calificacion: number | null): string | null {
    const codigos = new Set(this.#aprobadas.map((m) => m.codigo));
    const error = validarCambioCalificacion(codigo, calificacion, codigos);
    if (error) return error;
    const resto = this.#aprobadas.filter((m) => m.codigo !== codigo);
    return this.reemplazar(calificacion === null ? resto : [...resto, { codigo, calificacion }]);
  }

  /** Con `notificar: false`, el cambio no cuenta como local (por ejemplo, lo bajado de Drive). */
  reemplazar(
    materias: readonly MateriaAprobada[],
    { notificar = true }: OpcionesReemplazo = {},
  ): string | null {
    const aprobadas = normalizarAprobadas(materias);
    if (!this.#almacen.guardar(aprobadas)) return ERROR_AL_GUARDAR;
    this.#aplicar(aprobadas);
    if (notificar) {
      for (const suscriptor of this.#suscriptores) suscriptor(aprobadas);
    }
    return null;
  }

  #aplicar(aprobadas: readonly MateriaAprobada[]) {
    this.#aprobadas = aprobadas;
    this.#alActualizar?.(aprobadas);
  }

  #alEventoAlmacen = (evento: EventoAlmacen) => {
    if (evento.key !== null && evento.key !== CLAVES.materiasAprobadas) return;
    this.#aplicar(normalizarAprobadas(this.#almacen.leer()));
  };
}
