import { validarCambioCalificacion, type MateriaAprobada } from "#lib/plan/calificacion.js";
import { calcularProgreso, estadoMateria, type EstadoMateria } from "#lib/plan/progreso.js";
import {
  almacenNavegador,
  StoreProgreso,
  type OpcionesReemplazo,
  type Suscriptor,
} from "./store.js";

class Progreso {
  #aprobadas = $state.raw<readonly MateriaAprobada[]>([]);
  cargado = $state(false);

  #store = new StoreProgreso(almacenNavegador, (aprobadas) => {
    this.#aprobadas = aprobadas;
  });

  #calificaciones = $derived(new Map(this.#aprobadas.map((m) => [m.codigo, m.calificacion])));
  #codigos = $derived(new Set(this.#calificaciones.keys()));

  get aprobadas() {
    return this.#aprobadas;
  }

  resumen = $derived(calcularProgreso(this.#aprobadas));

  calificacionDe(codigo: string): number | null {
    return this.#calificaciones.get(codigo) ?? null;
  }

  estadoDe(codigo: string): EstadoMateria {
    return estadoMateria(codigo, this.#codigos);
  }

  errorAlAprobar(codigo: string, calificacion: number) {
    return validarCambioCalificacion(codigo, calificacion, this.#codigos);
  }

  cargar() {
    this.#store.cargar();
    this.cargado = true;
  }

  suscribir(suscriptor: Suscriptor): () => void {
    return this.#store.suscribir(suscriptor);
  }

  cambiarCalificacion(codigo: string, calificacion: number | null): string | null {
    return this.#store.cambiarCalificacion(codigo, calificacion);
  }

  reemplazar(materias: readonly MateriaAprobada[], opciones?: OpcionesReemplazo): string | null {
    return this.#store.reemplazar(materias, opciones);
  }
}

export default new Progreso();
