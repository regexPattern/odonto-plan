import { esEscritorio, siguienteFrame } from "./screen.js";

const DURACION_DETALLE_MS = 5000;

class UI {
  materiaSeleccionada = $state<string | null>(null);
  ayudaAbierta = $state(false);
  sincronizarAbierto = $state(false);
  detalleProgreso = $state(false);
  materiasResaltadas = $state(false);

  #temporizadorDetalle: ReturnType<typeof setTimeout> | undefined;

  seleccionar(codigo: string) {
    this.materiaSeleccionada = codigo;
    this.ayudaAbierta = false;
  }

  deseleccionar() {
    this.materiaSeleccionada = null;
  }

  deseleccionarEnMobile() {
    if (!esEscritorio()) this.deseleccionar();
  }

  alCambiarAyuda(abierta: boolean) {
    if (abierta) this.deseleccionar();
  }

  mostrarDetalleProgreso() {
    this.detalleProgreso = true;
    clearTimeout(this.#temporizadorDetalle);
    this.#temporizadorDetalle = setTimeout(
      () => (this.detalleProgreso = false),
      DURACION_DETALLE_MS,
    );
  }

  async resaltarMaterias() {
    this.materiasResaltadas = false;
    await siguienteFrame();
    this.materiasResaltadas = true;
  }

  alTocarGrafo() {
    this.ayudaAbierta = false;
    this.detalleProgreso = false;
  }
}

export default new UI();
