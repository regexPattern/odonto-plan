import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import type { OpcionesReemplazo, Suscriptor } from "#lib/progreso/store.js";
import { decidirAccion, type ResultadoPrimeraConexion } from "./accion.js";
import { escribirArchivo } from "./archivo.js";
import { aMapa, clonarMaterias, mismoProgreso } from "./combinar.js";
import { type EstadoSincronizacion, estaPausada, type Instantanea } from "./estado.js";
import type { AlmacenamientoSincronizacion, RegistroSincronizacion } from "./registro.js";
import type { Cuenta, FuenteDeTokens } from "./sesion.js";

export const DEBOUNCE_SUBIDA_MS = 2000;

export type MotivoErrorRemoto = "no-autorizado" | "sin-conexion" | "error-pasajero";

export class ErrorRemoto extends Error {
  constructor(readonly motivo: MotivoErrorRemoto) {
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

type CalificacionesPorMateria = Map<string, number | null>;
type Resolucion = Map<string, { elegida: number | null; descartada: number | null }>;
export type Elecciones = Partial<Record<string, "drive" | "dispositivo">>;

export type EventoMotor =
  | { tipo: "conflicto-revertido" }
  | { tipo: "conflicto-resuelto"; dispositivo: number; drive: number }
  | { tipo: "conectado"; resultado: ResultadoPrimeraConexion }
  | { tipo: "conflicto"; materias: number }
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
  let ultimaResolucion: Resolucion | null = null;
  let contadorDeCambios = 0;

  function publicar(cambios: Partial<Instantanea>) {
    if (cambios.cuenta !== undefined && cambios.cuenta?.id !== instantanea.cuenta?.id)
      ultimaResolucion = null;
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

  function cambiosParaRevertir(): CalificacionesPorMateria {
    const cambios: CalificacionesPorMateria = new Map();
    if (!ultimaResolucion) return cambios;
    const actuales = aMapa(progreso.aprobadas);
    for (const [codigo, { elegida, descartada }] of ultimaResolucion) {
      if ((actuales.get(codigo) ?? null) === elegida) cambios.set(codigo, descartada);
    }
    return cambios;
  }

  function invalidarResolucionSiCambio(): boolean {
    if (ultimaResolucion === null || cambiosParaRevertir().size > 0) return false;
    ultimaResolucion = null;
    return true;
  }

  function reconciliarConflicto(
    registro: RegistroSincronizacion,
    estadoAlDespejar?: EstadoSincronizacion,
  ): boolean {
    if (!registro.enConflicto?.length) {
      if (estadoAlDespejar) {
        invalidarResolucionSiCambio();
        publicar({ cuenta: registro.cuenta, estado: estadoAlDespejar });
      }
      return false;
    }
    const dispositivo = aMapa(progreso.aprobadas);
    const drive = aMapa(registro.base);
    const conflictos = registro.enConflicto
      .map((codigo) => ({
        codigo,
        dispositivo: dispositivo.get(codigo) ?? null,
        drive: drive.get(codigo) ?? null,
      }))
      .filter((c) => c.drive !== c.dispositivo);
    if (conflictos.length !== registro.enConflicto.length) {
      guardarRegistro({
        ...registro,
        enConflicto: conflictos.length ? conflictos.map((c) => c.codigo) : undefined,
      });
      if (!conflictos.length) {
        if (estadoAlDespejar) {
          invalidarResolucionSiCambio();
          publicar({ cuenta: registro.cuenta, estado: estadoAlDespejar });
        }
        return false;
      }
    }
    ultimaResolucion = null;
    publicar({ cuenta: registro.cuenta, estado: { tipo: "conflicto", conflictos } });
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
        invalidarResolucionSiCambio();
        publicarEstado({ tipo: "sincronizado" });
        avisarConexion(accion.primeraConexion);
        return;
      case "combinar":
        if (!aplicar(accion.materias)) return;
        invalidarResolucionSiCambio();
        await subir(sesion, accion.materias, ahoraIso(), cambiosAlLeer);
        avisarConexion(accion.primeraConexion);
        alEvento?.({ tipo: "combinado", materias: accion.distintas });
        return;
      case "conflicto":
        if (!mismoProgreso(progreso.aprobadas, accion.materias) && !aplicar(accion.materias))
          return;
        guardarRegistro(accion.registro);
        ultimaResolucion = null;
        reconciliarConflicto(accion.registro);
        avisarConexion(accion.primeraConexion);
        alEvento?.({ tipo: "conflicto", materias: accion.registro.enConflicto.length });
        return;
      case "problema":
        if (accion.registro !== null) guardarRegistro(accion.registro);
        publicarEstado({ tipo: accion.problema });
        return;
    }
  }

  async function sincronizar(): Promise<void> {
    const registro = leerRegistro();
    if (registro && reconciliarConflicto(registro)) return;
    const registroBorrado = instantanea.estado.tipo !== "iniciando" && registro === null;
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

  function estaEnPausa(registro: RegistroSincronizacion | null): boolean {
    const tipo = instantanea.estado.tipo;
    if (tipo === "no-conectado") return registro === null;
    if (tipo === "conflicto") return Boolean(registro?.enConflicto?.length);
    return estaPausada(tipo);
  }

  function pausadoParaSincronizar(): boolean {
    const registro = leerRegistro();
    if (instantanea.estado.tipo === "conflicto" && registro) {
      return reconciliarConflicto(registro);
    }
    return estaEnPausa(registro);
  }

  const sincronizarSiCorresponde = () =>
    encolar(async () => {
      if (!pausadoParaSincronizar()) await sincronizar();
    });

  const sincronizarSiHayPendientes = (otroMotivo: () => boolean) =>
    encolar(async () => {
      if (pausadoParaSincronizar()) return;
      if (!otroMotivo() && !leerRegistro()?.cambiosPendientes) return;
      await sincronizar();
    });

  const dejarDeEscuchar = progreso.suscribir(() => {
    contadorDeCambios++;
    const registro = leerRegistro();
    const tipo = instantanea.estado.tipo;
    const actualizado =
      registro !== null ? { ...registro, cambiosPendientes: true, modificado: ahoraIso() } : null;
    if (actualizado !== null) {
      guardarRegistro(actualizado);
    } else if (tipo === "no-conectado" || tipo === "iniciando") {
      if (invalidarResolucionSiCambio()) publicar({});
      return;
    }

    if (tipo === "iniciando") {
      if (invalidarResolucionSiCambio()) publicar({});
      return;
    }

    if (tipo === "conflicto" && actualizado !== null) {
      if (reconciliarConflicto(actualizado, { tipo: "sincronizado" })) return;
    } else {
      if (invalidarResolucionSiCambio()) publicar({});
      if (estaEnPausa(actualizado)) return;
    }

    cancelarSubidaProgramada();
    cancelarSubida = reloj.programar(() => {
      cancelarSubida = null;
      void sincronizarSiCorresponde();
    }, DEBOUNCE_SUBIDA_MS);
  });

  function aplicarElecciones(
    registro: RegistroSincronizacion,
    cambios: CalificacionesPorMateria,
    paraRevertir: Resolucion | null,
  ) {
    const materias = progreso.aprobadas.filter((m) => !cambios.has(m.codigo));
    for (const [codigo, calificacion] of cambios) {
      if (calificacion !== null) materias.push({ codigo, calificacion });
    }
    const error = progreso.reemplazar(materias, { notificar: false });
    if (error) return error;
    ultimaResolucion = paraRevertir;
    guardarRegistro({
      ...registro,
      enConflicto: undefined,
      cambiosPendientes: true,
      modificado: ahoraIso(),
    });
    cancelarSubidaProgramada();
    publicarEstado({ tipo: "sincronizando" });
    void sincronizarSiCorresponde();
    return null;
  }

  return {
    puedeRevertir: () => ultimaResolucion !== null,

    revertirConflicto(): string | null {
      const registro = leerRegistro();
      if (
        !ultimaResolucion ||
        !registro ||
        registro.enConflicto ||
        registro.cuenta?.id !== instantanea.cuenta?.id
      )
        return "No se pudo revertir el cambio.";
      const cambios = cambiosParaRevertir();
      if (!cambios.size) {
        ultimaResolucion = null;
        publicar({});
        return "Las materias cambiaron después de resolver el conflicto.";
      }
      const error = aplicarElecciones(registro, cambios, null);
      if (!error) alEvento?.({ tipo: "conflicto-revertido" });
      return error;
    },

    resolverConflicto(elecciones: Elecciones): string | null {
      const { estado, cuenta } = instantanea;
      const registro = leerRegistro();
      if (
        estado.tipo !== "conflicto" ||
        !registro?.enConflicto ||
        registro.cuenta?.id !== cuenta?.id
      )
        return "El conflicto cambió. Recargá la página.";
      const deDrive: CalificacionesPorMateria = new Map();
      const resolucion: Resolucion = new Map();
      for (const { codigo, drive, dispositivo } of estado.conflictos) {
        if (!elecciones[codigo]) return "Elegí qué conservar para cada materia.";
        if (elecciones[codigo] === "drive") {
          deDrive.set(codigo, drive);
          resolucion.set(codigo, { elegida: drive, descartada: dispositivo });
        } else {
          resolucion.set(codigo, { elegida: dispositivo, descartada: drive });
        }
      }
      const error = aplicarElecciones(registro, deDrive, resolucion);
      if (error) return error;
      alEvento?.({
        tipo: "conflicto-resuelto",
        dispositivo: estado.conflictos.length - deDrive.size,
        drive: deDrive.size,
      });
      return null;
    },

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
      return sincronizarSiHayPendientes(() => habiaSubidaProgramada);
    },

    alRecuperarLaConexion: () =>
      sincronizarSiHayPendientes(() => instantanea.estado.tipo === "sin-conexion"),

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
