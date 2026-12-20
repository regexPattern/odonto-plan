// Motor de sincronización automática: mantiene al día el progreso del dispositivo con el archivo de
// la carpeta de la app en Google Drive. Es TS puro con todas sus dependencias inyectadas (remoto,
// operación de progreso, almacenamiento del registro, fuente de tokens y reloj), para probarlo con
// fakes en memoria.

import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import type { OpcionesReemplazo, Suscriptor } from "#lib/progreso/store.js";
import { decidirAccion, type ResultadoPrimeraConexion } from "./accion.js";
import { escribirArchivo } from "./archivo.js";
import { clonarMaterias, mismoProgreso } from "./combinar.js";
import { type EstadoSincronizacion, estaPausada, type Instantanea } from "./estado.js";
import type { AlmacenamientoSincronizacion, RegistroSincronizacion } from "./registro.js";
import type { Cuenta, FuenteDeTokens } from "./sesion.js";

/** Espera desde el último cambio de progreso antes de subir: varios cambios, una escritura. */
export const DEBOUNCE_SUBIDA_MS = 2000;

/** Falla de una llamada a Google Drive. */
export class ErrorRemoto extends Error {
  constructor(
    /** `no-autorizado`: el access token venció (401). `sin-conexion`: sin red o falla pasajera. */
    readonly motivo: "no-autorizado" | "sin-conexion",
  ) {
    super(`Google Drive: ${motivo}`);
  }
}

/** El archivo de progreso en Google Drive, como texto. Lanza `ErrorRemoto`. */
export type Remoto = {
  /**
   * La `version` del archivo, o `null` si no existe. El contenido se baja aparte y solo si hace
   * falta: `null` si el archivo se borró entre la consulta y la bajada.
   */
  leer(
    token: string,
  ): Promise<{ version: string; bajarContenido(): Promise<string | null> } | null>;
  /** Escribe (o crea) el archivo y devuelve su nueva `version`. */
  escribir(token: string, contenido: string): Promise<string>;
};

/** La operación única de progreso: el motor la escucha y aplica con ella lo bajado o combinado. */
export type ProgresoMotor = {
  readonly aprobadas: readonly MateriaAprobada[];
  reemplazar(materias: readonly MateriaAprobada[], opciones?: OpcionesReemplazo): string | null;
  suscribir(suscriptor: Suscriptor): () => void;
};

export type Reloj = {
  /** Milisegundos, como `Date.now`. */
  ahora(): number;
  /** Como `setTimeout`; devuelve la función para cancelarlo. */
  programar(fn: () => void, ms: number): () => void;
};

/** Eventos de negocio emitidos por el motor para analítica. */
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

/** Una sesión de Google Drive con la que se puede sincronizar. */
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
  /** Todas las sincronizaciones pasan en fila, nunca dos a la vez. */
  let cola: Promise<void> = Promise.resolve();
  let cancelarSubida: (() => void) | null = null;
  /** Cuenta los cambios locales para detectar los que llegan mientras una subida está en curso. */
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

  /** El evento `conectado`, solo la primera vez que este dispositivo sincroniza con la cuenta. */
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
    } catch {
      // Sin almacenamiento: la sincronización sigue en memoria hasta recargar.
    }
  }

  function borrarRegistro() {
    try {
      almacenamiento.borrarRegistro();
    } catch {
      // Sin almacenamiento.
    }
  }

  function encolar(tarea: () => Promise<void>): Promise<void> {
    cola = cola.then(tarea).catch(() => {
      // Una falla inesperada o de red no traba la fila: se reintenta en el próximo evento.
      publicarEstado({ tipo: "sin-conexion" });
    });
    return cola;
  }

  /** La sesión, o `null` si no se puede sincronizar (deja el estado adecuado). */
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
        // Quien nunca conectó no ve "sin conexión": la app queda como siempre.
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
    // La base guarda exactamente lo escrito en Google Drive en `version`, nunca cambios de después.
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

  /**
   * Aplica `materias` en el dispositivo. Si no se pudo guardar, queda como estaba y se reintenta
   * más tarde.
   */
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
    // El contenido se baja solo si la `version` no es la última sincronizada: subir lo pendiente
    // (por ejemplo al ocultarse la pestaña) cuesta una consulta y una escritura.
    const previo = leerRegistro();
    const versionSincronizada = previo?.cuenta?.id === cuenta.id ? previo.version : null;
    let contenido: string | null = null;
    if (enGoogleDrive !== null && enGoogleDrive.version !== versionSincronizada) {
      contenido = await enGoogleDrive.bajarContenido();
    }

    // Se lee el estado guardado y el progreso al terminar de leer Google Drive, siempre desde
    // localStorage (nunca de memoria), para convivir con otras pestañas y con cambios hechos
    // mientras se consultaba Google Drive. Entre esta lectura y aplicar lo bajado no hay `await`.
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
        // Sin resolución de conflictos aún (#14), no se escribe progreso en ningún lado.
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

  /** Lee Google Drive, lo compara con lo último sincronizado y sube, baja, combina o pausa. */
  async function sincronizar(): Promise<void> {
    // Si el registro desapareció estando ya conectados (otra pestaña desconectó o se limpió el
    // almacenamiento), se renueva contra el Worker en vez de usar el token en memoria.
    const registroBorrado = instantanea.estado.tipo !== "iniciando" && leerRegistro() === null;
    let sesion = await obtenerSesion(registroBorrado);
    if (sesion === null) return;
    try {
      await sincronizarCon(sesion);
    } catch (error) {
      if (!(error instanceof ErrorRemoto && error.motivo === "no-autorizado")) throw error;
      // El access token venció antes de lo previsto: uno nuevo y se reintenta una vez.
      sesion = await obtenerSesion(true);
      if (sesion === null) return;
      await sincronizarCon(sesion);
    }
  }

  /**
   * Si el motor no sincroniza. Una pestaña que quedó en "no conectado" sí sincroniza si hay
   * registro en localStorage: otra pestaña conectó Google Drive después de abrirla.
   */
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
    // Se decide por el registro de localStorage, nunca por el estado en memoria, que puede ser
    // viejo: otra pestaña pudo conectar Google Drive después de abrir esta.
    const registro = leerRegistro();
    const tipo = instantanea.estado.tipo;
    if (registro !== null) {
      guardarRegistro({ ...registro, cambiosPendientes: true, modificado: ahoraIso() });
    } else if (tipo === "no-conectado" || tipo === "iniciando") {
      // Quien nunca conectó no guarda nada en localStorage.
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

    /** Recibe la instantánea actual y cada cambio. Devuelve la función para cancelar. */
    suscribir(suscriptor: (instantanea: Instantanea) => void): () => void {
      suscriptores.add(suscriptor);
      suscriptor(instantanea);
      return () => suscriptores.delete(suscriptor);
    },

    /** Al abrir la página: baja lo último de Google Drive o sube lo pendiente. */
    alAbrirLaPagina: () => encolar(sincronizar),

    /** Al volver a la pestaña (`visibilitychange` → visible). */
    alVolverALaPestana: sincronizarSiCorresponde,

    /** Al ocultarse la pestaña (`visibilitychange` → hidden): sube enseguida si hay pendientes. */
    alOcultarseLaPestana() {
      const habiaSubidaProgramada = cancelarSubida !== null;
      cancelarSubidaProgramada();
      return encolar(async () => {
        if (enPausa()) return;
        if (!habiaSubidaProgramada && !leerRegistro()?.cambiosPendientes) return;
        await sincronizar();
      });
    },

    /** Deja de sincronizar este dispositivo. El progreso local y el de Google Drive no se tocan. */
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

    /** Se resuelve cuando no queda ninguna sincronización en curso. */
    esperar: (): Promise<void> => cola,

    /** Deja de escuchar los cambios de progreso y cancela subidas pendientes. */
    detener() {
      dejarDeEscuchar();
      cancelarSubidaProgramada();
    },
  };
}

export type Motor = ReturnType<typeof crearMotorDeSincronizacion>;
