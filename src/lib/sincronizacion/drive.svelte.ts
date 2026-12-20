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
import { crearFotoDeCuenta, type FotoDeCuenta } from "./foto.js";
import { crearMotorDeSincronizacion, type Motor, type Elecciones } from "./motor.js";
import { normalizarRegistro } from "./registro.js";
import { type AvisoDrive, type Cuenta, fuenteDeTokens, leerAvisoDrive } from "./sesion.js";

const leerRegistroLocal = () => normalizarRegistro(leerJson(CLAVES.sincronizacion));

export class ConexionDrive {
  #instantanea = $state.raw<Instantanea>({ estado: { tipo: "iniciando" }, cuenta: null });
  puedeRevertir = $state(false);
  desconectando = $state(false);
  error = $state<string | null>(null);
  aviso = $state<AvisoDrive | null>(null);
  #driveRegistrado: boolean | null = null;
  #versionFoto = $state(0);
  #foto: FotoDeCuenta;
  #motor: Motor;
  #desuscribirMotor: () => void;

  constructor() {
    this.#foto = crearFotoDeCuenta({
      fetch: (url, init) => fetch(url, init),
      almacenamiento: {
        leer: () => leerJson(CLAVES.fotoCuenta),
        guardar: (foto) => {
          guardarJson(CLAVES.fotoCuenta, foto);
        },
        borrar: () => {
          borrar(CLAVES.fotoCuenta);
        },
      },
      alCambiar: () => this.#versionFoto++,
    });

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
        } else if (evento.tipo === "conflicto-resuelto") {
          registrarEvento({
            nombre: "drive-conflicto-resuelto",
            dispositivo: evento.dispositivo,
            drive: evento.drive,
          });
        } else if (evento.tipo === "conflicto-revertido") {
          registrarEvento({ nombre: "drive-conflicto-revertido" });
        } else {
          registrarEvento({ nombre: `drive-${evento.tipo}`, materias: evento.materias });
        }
      },
    });

    this.#desuscribirMotor = this.#motor.suscribir((instantanea) => {
      this.#instantanea = instantanea;
      const puedeRevertirAntes = this.puedeRevertir;
      this.puedeRevertir = this.#motor.puedeRevertir();
      if (!puedeRevertirAntes && this.puedeRevertir) {
        this.error = null;
      }
      const tipo = instantanea.estado.tipo;
      if (tipo === "no-conectado") this.#foto.olvidar();
      else if (tipo !== "sin-conexion")
        void this.#foto.actualizar(instantanea.cuenta?.foto ?? null);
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

  get foto(): string | null {
    void this.#versionFoto;
    return this.#foto.mostrar(this.cuenta?.foto ?? null);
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

  resolverConflicto(elecciones: Elecciones) {
    return this.#motor.resolverConflicto(elecciones);
  }

  revertirConflicto(): string | null {
    const error = this.#motor.revertirConflicto();
    if (error === null) this.error = null;
    return error;
  }

  revertirConflictoEnPanel(): boolean {
    this.error = null;
    const error = this.#motor.revertirConflicto();
    if (error !== null) {
      this.error = error;
      return false;
    }
    return true;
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
