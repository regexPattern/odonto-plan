import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import type { OpcionesReemplazo, Suscriptor } from "#lib/progreso/store.js";
import { decidirAccion, type ResultadoPrimeraConexion } from "./accion.js";
import { escribirArchivo } from "./archivo.js";
import { clonarMaterias, mismoProgreso } from "./combinar.js";
import { type EstadoSincronizacion, estaPausada, type Instantanea } from "./estado.js";
import type { AlmacenamientoSincronizacion, RegistroSincronizacion } from "./registro.js";
import type { Cuenta, FuenteDeTokens } from "./sesion.js";

export const DEBOUNCE_SUBIDA_MS = 2000;

export class ErrorRemoto extends Error {
  constructor(readonly motivo: "no-autorizado" | "sin-conexion") {
    super(`Google Drive: ${motivo}`);
  }
}

export type Remoto = {
  leer(
    token: string,
  ): Promise<{ version: string; bajarContenido(): Promise<string | null> } | null>;
  escribir(token: string, contenido: string): Promise<string>;
};

export type ProgresoMotor = {
  readonly aprobadas: readonly MateriaAprobada[];
  reemplazar(materias: readonly MateriaAprobada[], opciones?: OpcionesReemplazo): string | null;
  suscribir(suscriptor: Suscriptor): () => void;
};

export type Reloj = {
  ahora(): number;
  programar(fn: () => void, ms: number): () => void;
};

export type EventoMotor =
  | { tipo: "conectado"; resultado: ResultadoPrimeraConexion }
  | { tipo: "combinado"; materias: number };

type Dependencias = {
  remoto: Remoto;
  progreso: ProgresoMotor;
  almacenamiento: AlmacenamientoSincronizacion;
  fuenteDeTokens: FuenteDeTokens;
  reloj: Reloj;
  alEvento?: (evento: EventoMotor) => void;
};

type Sesion = { accessToken: string; cuenta: Cuenta };

export function crearMotorDeSincronizacion({
  remoto,
  progreso,
  almacenamiento,
  fuenteDeTokens,
  reloj,
  alEvento,
}: Dependencias) {
  let instantanea: Instantanea = { estado: { tipo: "iniciando" }, cuenta: null };
  const suscriptores = new Set<(instantanea: Instantanea) => void>();
  let cola: Promise<void> = Promise.resolve();
  let cancelarSubida: (() => void) | null = null;
  let contadorDeCambios = 0;

  function publicar(cambios: Partial<Instantanea>) {
    instantanea = { ...instantanea, ...cambios };
    for (const suscriptor of suscriptores) suscriptor(instantanea);
  }

  const publicarEstado = (estado: EstadoSincronizacion) => publicar({ estado });

  const ahoraIso = () => new Date(reloj.ahora()).toISOString();

  function cancelarSubidaProgramada() {
    cancelarSubida?.();
    cancelarSubida = null;
  }

  function avisarConexion(resultado: ResultadoPrimeraConexion | null) {
    if (resultado !== null) alEvento?.({ tipo: "conectado", resultado });
  }

  const leerRegistro = (): RegistroSincronizacion | null => {
    try {
      return almacenamiento.leerRegistro();
    } catch {
      return null;
    }
  };

  function guardarRegistro(registro: RegistroSincronizacion) {
    try {
      almacenamiento.guardarRegistro(registro);
    } catch {}
  }

  function borrarRegistro() {
    try {
      almacenamiento.borrarRegistro();
    } catch {}
  }

  function encolar(tarea: () => Promise<void>): Promise<void> {
    cola = cola.then(tarea).catch(() => {
      publicarEstado({ tipo: "sin-conexion" });
    });
    return cola;
  }

  async function obtenerSesion(renovar = false): Promise<Sesion | null> {
    const registro = leerRegistro();
    const sesion = await (renovar ? fuenteDeTokens.renovar() : fuenteDeTokens.obtener());
    switch (sesion.estado) {
      case "conectado":
        return { accessToken: sesion.accessToken, cuenta: sesion.cuenta };
      case "no-conectado":
        if (registro !== null) borrarRegistro();
        publicar({ estado: { tipo: "no-conectado" }, cuenta: null });
        return null;
      case "sesion-cerrada":
        publicar({ estado: { tipo: "sesion-cerrada" }, cuenta: null });
        return null;
      case "error-pasajero":
        if (registro !== null) {
          publicar({ estado: { tipo: "sin-conexion" }, cuenta: registro.cuenta });
        } else {
          publicar({ estado: { tipo: "no-conectado" }, cuenta: null });
        }
        return null;
    }
  }

  async function subir(
    { accessToken, cuenta }: Sesion,
    materias: readonly MateriaAprobada[],
    modificadoPrevio: string | null,
    cambiosAlLeer: number,
  ): Promise<void> {
    const modificado = modificadoPrevio ?? ahoraIso();
    const version = await remoto.escribir(accessToken, escribirArchivo(materias, modificado));
    const huboCambiosDuranteSubida =
      contadorDeCambios !== cambiosAlLeer || !mismoProgreso(progreso.aprobadas, materias);
    guardarRegistro({
      cuenta,
      version,
      base: clonarMaterias(materias),
      cambiosPendientes: huboCambiosDuranteSubida,
      modificado: huboCambiosDuranteSubida
        ? (leerRegistro()?.modificado ?? modificado)
        : modificado,
    });
    publicarEstado({ tipo: "sincronizado" });
  }

  function aplicar(materias: readonly MateriaAprobada[]): boolean {
    if (progreso.reemplazar(materias, { notificar: false }) === null) return true;
    publicarEstado({ tipo: "sin-conexion" });
    return false;
  }

  function bajar(
    cuenta: Cuenta,
    version: string,
    materias: readonly MateriaAprobada[],
    modificado: string | null,
  ): boolean {
    if (!mismoProgreso(progreso.aprobadas, materias) && !aplicar(materias)) return false;
    guardarRegistro({
      cuenta,
      version,
      base: clonarMaterias(materias),
      cambiosPendientes: false,
      modificado,
    });
    return true;
  }

  async function sincronizarCon(sesion: Sesion): Promise<void> {
    const { accessToken, cuenta } = sesion;
    publicar({ estado: { tipo: "sincronizando" }, cuenta });
    const enGoogleDrive = await remoto.leer(accessToken);
    const previo = leerRegistro();
    const versionSincronizada = previo?.cuenta?.id === cuenta.id ? previo.version : null;
    let contenido: string | null = null;
    if (enGoogleDrive !== null && enGoogleDrive.version !== versionSincronizada) {
      contenido = await enGoogleDrive.bajarContenido();
    }

    const cambiosAlLeer = contadorDeCambios;
    cancelarSubidaProgramada();
    const accion = decidirAccion({
      registro: leerRegistro(),
      cuenta,
      dispositivo: progreso.aprobadas,
      enGoogleDrive: enGoogleDrive && { version: enGoogleDrive.version, contenido },
    });

    switch (accion.tipo) {
      case "al-dia":
        guardarRegistro(accion.registro);
        publicarEstado({ tipo: "sincronizado" });
        avisarConexion(accion.primeraConexion);
        return;
      case "subir":
        await subir(sesion, accion.materias, accion.modificado, cambiosAlLeer);
        avisarConexion(accion.primeraConexion);
        return;
      case "bajar":
        if (!bajar(cuenta, accion.version, accion.materias, accion.modificado)) return;
        publicarEstado({ tipo: "sincronizado" });
        avisarConexion(accion.primeraConexion);
        return;
      case "combinar":
        if (!aplicar(accion.materias)) return;
        await subir(sesion, accion.materias, ahoraIso(), cambiosAlLeer);
        avisarConexion(accion.primeraConexion);
        alEvento?.({ tipo: "combinado", materias: accion.distintas });
        return;
      case "conflicto":
        if (accion.registro !== null) guardarRegistro(accion.registro);
        publicarEstado({ tipo: "conflicto", conflictos: accion.conflictos });
        avisarConexion(accion.primeraConexion);
        return;
      case "problema":
        if (accion.registro !== null) guardarRegistro(accion.registro);
        publicarEstado({ tipo: accion.problema });
        return;
    }
  }

  async function sincronizar(): Promise<void> {
    const registroBorrado = instantanea.estado.tipo !== "iniciando" && leerRegistro() === null;
    let sesion = await obtenerSesion(registroBorrado);
    if (sesion === null) return;
    try {
      await sincronizarCon(sesion);
    } catch (error) {
      if (!(error instanceof ErrorRemoto && error.motivo === "no-autorizado")) throw error;
      sesion = await obtenerSesion(true);
      if (sesion === null) return;
      await sincronizarCon(sesion);
    }
  }

  function enPausa(registro = leerRegistro()): boolean {
    const tipo = instantanea.estado.tipo;
    if (tipo === "no-conectado") return registro === null;
    return estaPausada(tipo);
  }

  const sincronizarSiCorresponde = () =>
    encolar(async () => {
      if (!enPausa()) await sincronizar();
    });

  const dejarDeEscuchar = progreso.suscribir(() => {
    contadorDeCambios++;
    const registro = leerRegistro();
    const tipo = instantanea.estado.tipo;
    if (registro !== null) {
      guardarRegistro({ ...registro, cambiosPendientes: true, modificado: ahoraIso() });
    } else if (tipo === "no-conectado" || tipo === "iniciando") {
      return;
    }
    if (tipo === "iniciando" || enPausa(registro)) return;
    cancelarSubidaProgramada();
    cancelarSubida = reloj.programar(() => {
      cancelarSubida = null;
      void sincronizarSiCorresponde();
    }, DEBOUNCE_SUBIDA_MS);
  });

  return {
    actual: (): Instantanea => instantanea,

    suscribir(suscriptor: (instantanea: Instantanea) => void): () => void {
      suscriptores.add(suscriptor);
      suscriptor(instantanea);
      return () => suscriptores.delete(suscriptor);
    },

    alAbrirLaPagina: () => encolar(sincronizar),

    alVolverALaPestana: sincronizarSiCorresponde,

    alOcultarseLaPestana() {
      const habiaSubidaProgramada = cancelarSubida !== null;
      cancelarSubidaProgramada();
      return encolar(async () => {
        if (enPausa()) return;
        if (!habiaSubidaProgramada && !leerRegistro()?.cambiosPendientes) return;
        await sincronizar();
      });
    },

    alRecuperarLaConexion: () =>
      encolar(async () => {
        if (enPausa()) return;
        const fallo = instantanea.estado.tipo === "sin-conexion";
        if (!fallo && !leerRegistro()?.cambiosPendientes) return;
        await sincronizar();
      }),

    desconectar: async (): Promise<boolean> => {
      let desconectado = false;
      await encolar(async () => {
        if (!(await fuenteDeTokens.desconectar())) return;
        desconectado = true;
        cancelarSubidaProgramada();
        borrarRegistro();
        publicar({ estado: { tipo: "no-conectado" }, cuenta: null });
      });
      return desconectado;
    },

    esperar: (): Promise<void> => cola,

    detener() {
      dejarDeEscuchar();
      cancelarSubidaProgramada();
    },
  };
}

export type Motor = ReturnType<typeof crearMotorDeSincronizacion>;
