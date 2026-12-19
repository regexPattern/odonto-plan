import { validarCambioCalificacion, type MateriaAprobada } from "#lib/plan/calificacion.js";
import {
  calcularProgreso,
  estadoMateria,
  normalizarAprobadas,
  type EstadoMateria,
} from "#lib/plan/progreso.js";
import { CLAVES, guardarJson, leerJson } from "#lib/storage.js";

const ERROR_AL_GUARDAR = "No se pudo guardar en este dispositivo. No se aplicaron cambios.";

class Progreso {
  #aprobadas = $state.raw<readonly MateriaAprobada[]>([]);
  cargado = $state(false);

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
    this.#aprobadas = normalizarAprobadas(leerJson(CLAVES.materiasAprobadas));
    this.cargado = true;
  }

  cambiarCalificacion(codigo: string, calificacion: number | null): string | null {
    const error = validarCambioCalificacion(codigo, calificacion, this.#codigos);
    if (error) return error;
    const resto = this.#aprobadas.filter((m) => m.codigo !== codigo);
    return this.reemplazar(calificacion === null ? resto : [...resto, { codigo, calificacion }]);
  }

  reemplazar(materias: readonly MateriaAprobada[]): string | null {
    const aprobadas = normalizarAprobadas(materias);
    if (!guardarJson(CLAVES.materiasAprobadas, aprobadas)) return ERROR_AL_GUARDAR;
    this.#aprobadas = aprobadas;
    return null;
  }
}

export default new Progreso();
