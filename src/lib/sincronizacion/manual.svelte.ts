import { registrarEvento } from "#lib/analytics.js";
import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import progreso from "#lib/progreso/state.svelte.js";
import { Portapapeles } from "#lib/ui/clipboard.svelte.js";
import ui from "#lib/ui/state.svelte.js";
import { codificar, crearEnlace, decodificar } from "./codigo.js";

export type Seccion = "enviar" | "recibir";
export type Copiable = "enlace" | "codigo";

const DURACION_CONFIRMACION_MS = 2000;

export class SincronizacionManual {
  seccion = $state<Seccion>("enviar");
  entrada = $state("");
  previa = $state.raw<MateriaAprobada[] | null>(null);
  anterior = $state.raw<readonly MateriaAprobada[] | null>(null);
  error = $state<string | null>(null);
  confirmacion = $state<"recibido" | "revertido" | null>(null);
  readonly portapapeles = new Portapapeles<Copiable>();
  #temporizador: ReturnType<typeof setTimeout> | undefined;

  readonly codigo = $derived(codificar(progreso.aprobadas));
  readonly enlace = $derived(crearEnlace(this.codigo, window.location));

  irA(seccion: Seccion) {
    this.seccion = seccion;
    this.limpiarMensajes();
  }

  limpiarMensajes() {
    this.error = null;
    this.confirmacion = null;
  }

  alCerrar() {
    this.previa = null;
    this.portapapeles.reiniciar();
    this.limpiarMensajes();
  }

  previsualizar(origen: "pegado" | "enlace" = "pegado") {
    this.limpiarMensajes();
    this.previa = null;
    try {
      this.previa = decodificar(this.entrada);
      registrarEvento({ nombre: "sync_previsualizado", origen, materias: this.previa.length });
    } catch (e) {
      this.#fallar("previsualizar", (e as Error).message);
    }
  }

  abrirEnlace(enlace: string) {
    this.entrada = enlace;
    this.seccion = "recibir";
    ui.sincronizarAbierto = true;
    this.previsualizar("enlace");
  }

  recibir() {
    if (!this.previa) return;
    const anterior = progreso.aprobadas;
    const error = progreso.reemplazar(this.previa);
    if (error) return this.#fallar("guardar", error);
    registrarEvento({ nombre: "sync_aplicado", materias: this.previa.length });
    this.anterior = anterior;
    this.previa = null;
    this.entrada = "";
    this.#confirmar("recibido");
  }

  revertir() {
    if (!this.anterior) return;
    const error = progreso.reemplazar(this.anterior);
    if (error) return this.#fallar("guardar", error);
    registrarEvento({ nombre: "sync_revertido" });
    this.anterior = null;
    this.#confirmar("revertido");
  }

  async copiar(id: Copiable) {
    try {
      await this.portapapeles.copiar(id, id === "enlace" ? this.enlace : this.codigo);
      this.error = null;
      registrarEvento({ nombre: "sync_copiado", tipo: id });
    } catch {
      this.#fallar(
        "copiar",
        "No se pudo copiar automáticamente. Seleccioná el texto y copialo manualmente.",
      );
    }
  }

  #fallar(etapa: "previsualizar" | "guardar" | "copiar", mensaje: string) {
    this.error = mensaje;
    registrarEvento({ nombre: "sync_error", etapa, mensaje });
  }

  #confirmar(tipo: "recibido" | "revertido") {
    this.error = null;
    this.confirmacion = tipo;
    clearTimeout(this.#temporizador);
    this.#temporizador = setTimeout(() => {
      this.confirmacion = null;
      if (tipo === "recibido") {
        ui.sincronizarAbierto = false;
        this.alCerrar();
      }
    }, DURACION_CONFIRMACION_MS);
  }
}
