import { registrarEvento, registrarPreferencias } from "#lib/analytics.js";
import progreso from "#lib/progreso/state.svelte.js";
import { borrar, CLAVES, guardarJson, leerJson } from "#lib/storage.js";
import { crearRemotoDrive } from "./cliente-drive.js";
import {
  type EstadoSincronizacion,
  estaActiva,
  type Instantanea,
  type IndicadorDeEstado,
  indicadorDeEstado,
} from "./estado.js";
import { crearMotorDeSincronizacion, type Motor } from "./motor.js";
import { normalizarRegistro } from "./registro.js";
import { type AvisoDrive, type Cuenta, fuenteDeTokens, leerAvisoDrive } from "./sesion.js";

const leerRegistroLocal = () => normalizarRegistro(leerJson(CLAVES.sincronizacion));

export class ConexionDrive {
  #instantanea = $state.raw<Instantanea>({ estado: { tipo: "iniciando" }, cuenta: null });
  desconectando = $state(false);
  error = $state<string | null>(null);
  aviso = $state<AvisoDrive | null>(null);
  #driveRegistrado: boolean | null = null;
  #motor: Motor;
  #desuscribirMotor: () => void;

  constructor() {
    this.#motor = crearMotorDeSincronizacion({
      remoto: crearRemotoDrive({ fetch: (url, init) => fetch(url, init) }),
      progreso,
      almacenamiento: {
        leerRegistro: leerRegistroLocal,
        guardarRegistro: (registro) => {
          guardarJson(CLAVES.sincronizacion, registro);
        },
        borrarRegistro: () => {
          borrar(CLAVES.sincronizacion);
        },
      },
      fuenteDeTokens,
      reloj: {
        ahora: () => Date.now(),
        programar: (fn, ms) => {
          const id = setTimeout(fn, ms);
          return () => clearTimeout(id);
        },
      },
      alEvento: (evento) => {
        if (evento.tipo === "conectado") {
          registrarEvento({ nombre: "drive-conectado", resultado: evento.resultado });
        } else {
          registrarEvento({ nombre: "drive-combinado", materias: evento.materias });
        }
      },
    });

    this.#desuscribirMotor = this.#motor.suscribir((instantanea) => {
      this.#instantanea = instantanea;
      const tipo = instantanea.estado.tipo;
      if (tipo === "iniciando") return;
      const activo = estaActiva(tipo);
      if (this.#driveRegistrado !== activo) {
        this.#driveRegistrado = activo;
        registrarPreferencias({ drive: activo });
      }
    });
  }

  get estado(): EstadoSincronizacion {
    return this.#instantanea.estado;
  }

  get cuenta(): Cuenta | null {
    return this.#instantanea.cuenta;
  }

  get activa(): boolean {
    const tipo = this.estado.tipo;
    if (tipo === "iniciando") return leerRegistroLocal() !== null;
    return estaActiva(tipo);
  }

  get indicador(): IndicadorDeEstado | null {
    return indicadorDeEstado(this.estado.tipo);
  }

  get avisoVisible(): AvisoDrive | null {
    const tipo = this.estado.tipo;
    return tipo !== "iniciando" && !estaActiva(tipo) ? this.aviso : null;
  }

  iniciar(): () => void {
    void this.#motor.alAbrirLaPagina();
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === "visible") void this.#motor.alVolverALaPestana();
      else if (document.visibilityState === "hidden") void this.#motor.alOcultarseLaPestana();
    };
    // Solo como aviso para sincronizar: el estado sin conexión lo decide una request fallida, no
    // `navigator.onLine`, que no detecta una red sin salida a internet.
    const alRecuperarLaConexion = () => void this.#motor.alRecuperarLaConexion();
    document.addEventListener("visibilitychange", alCambiarVisibilidad);
    window.addEventListener("online", alRecuperarLaConexion);
    return () => {
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      window.removeEventListener("online", alRecuperarLaConexion);
      this.#desuscribirMotor();
      this.#motor.detener();
    };
  }

  alVolverDeGoogle(marca: string) {
    this.aviso = leerAvisoDrive(marca);
  }

  limpiarMensajes() {
    this.aviso = null;
    this.error = null;
  }

  async desconectar() {
    this.desconectando = true;
    this.error = null;
    const desconectado = await this.#motor.desconectar();
    this.desconectando = false;
    if (!desconectado) {
      this.error = "No se pudo desconectar. Revisá tu conexión a internet y probá de nuevo.";
      return;
    }
    registrarEvento({ nombre: "drive-desconectado" });
  }
}
