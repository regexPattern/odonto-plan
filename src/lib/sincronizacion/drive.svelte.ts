import { registrarEvento, registrarPreferencias } from "#lib/analytics.js";
import {
  type AvisoDrive,
  type Cuenta,
  type EstadoSesion,
  fuenteDeTokens,
  leerAvisoDrive,
  requiereConectar,
} from "./sesion.js";

export type EstadoDrive = EstadoSesion | "cargando";

export class ConexionDrive {
  estado = $state<EstadoDrive>("cargando");
  cuenta = $state.raw<Cuenta | null>(null);
  desconectando = $state(false);
  error = $state<string | null>(null);
  /** Lo que informó el callback al volver de Google, si la conexión no se completó. */
  aviso = $state<AvisoDrive | null>(null);

  /** El aviso solo tiene sentido mientras el estudiante sigue sin conectar. */
  get avisoVisible(): AvisoDrive | null {
    return this.estado !== "cargando" && requiereConectar(this.estado) ? this.aviso : null;
  }

  async cargar() {
    this.estado = "cargando";
    this.error = null;
    const sesion = await fuenteDeTokens.obtener();
    this.estado = sesion.estado;
    if (sesion.estado === "conectado") {
      this.cuenta = sesion.cuenta;
      registrarPreferencias({ drive: true });
    } else if (requiereConectar(sesion.estado)) {
      this.cuenta = null;
      registrarPreferencias({ drive: false });
    }
  }

  /** Al volver de Google con la marca `?drive=…` en la URL. */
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
    const desconectado = await fuenteDeTokens.desconectar();
    this.desconectando = false;
    if (!desconectado) {
      this.error = "No se pudo desconectar. Revisá tu conexión a internet y probá de nuevo.";
      return;
    }
    this.estado = "no-conectado";
    this.cuenta = null;
    registrarPreferencias({ drive: false });
    registrarEvento({ nombre: "drive-desconectado" });
  }
}
