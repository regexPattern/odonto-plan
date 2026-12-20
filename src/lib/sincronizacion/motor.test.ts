import { describe, expect, it } from "vitest";
import type { MateriaAprobada } from "#lib/plan/calificacion.js";
import { MATERIAS, PLAN } from "#lib/plan/index.js";
import { StoreProgreso, type Almacen, type EventoAlmacen } from "#lib/progreso/store.js";
import { CLAVES } from "#lib/storage.js";
import { FORMATO_ARCHIVO } from "./archivo.js";
import {
  crearMotorDeSincronizacion,
  DEBOUNCE_SUBIDA_MS,
  ErrorRemoto,
  type EventoMotor,
  type Reloj,
  type Remoto,
} from "./motor.js";
import type { AlmacenamientoSincronizacion, RegistroSincronizacion } from "./registro.js";
import type { Cuenta, FuenteDeTokens, SesionDrive } from "./sesion.js";

const CARLOS: Cuenta = {
  id: "google-sub-carlos",
  nombre: "Carlos Castillo",
  email: "carlos@example.com",
  foto: "https://lh3.googleusercontent.com/carlos",
};

const IRENE: Cuenta = {
  id: "google-sub-irene",
  nombre: "Irene Cardona",
  email: "irene@example.com",
  foto: null,
};

const CBC = PLAN.anios[0].materias;

const aprobadas = (...pares: [indice: number, calificacion: number][]): MateriaAprobada[] =>
  pares.map(([indice, calificacion]) => ({ codigo: CBC[indice].codigo, calificacion }));

class DriveFalso {
  archivo: { version: string; contenido: string } | null = null;
  lecturas = 0;
  descargas = 0;
  escrituras = 0;
  tokensValidos = new Set<string>(["token-1"]);
  antesDeEscribir: (() => void) | null = null;
  #ultimaVersion = 100;

  plantar(contenido: unknown) {
    this.#ultimaVersion += 7;
    this.archivo = { version: String(this.#ultimaVersion), contenido: JSON.stringify(contenido) };
  }

  plantarMaterias(materias: readonly MateriaAprobada[], modificado: string | null = null) {
    this.plantar({ formato: FORMATO_ARCHIVO, modificado, materias });
  }

  get contenido(): unknown {
    return this.archivo && JSON.parse(this.archivo.contenido);
  }

  get materias(): MateriaAprobada[] | null {
    return this.archivo && (this.contenido as { materias: MateriaAprobada[] }).materias;
  }

  remoto: Remoto = {
    leer: async (token) => {
      this.#verificar(token);
      this.lecturas++;
      if (this.archivo === null) return null;
      const { version, contenido } = this.archivo;
      return {
        version,
        bajarContenido: async () => {
          this.#verificar(token);
          this.descargas++;
          return contenido;
        },
      };
    },
    escribir: async (token, contenido) => {
      this.#verificar(token);
      const antes = this.antesDeEscribir;
      this.antesDeEscribir = null;
      antes?.();
      this.#ultimaVersion += 3;
      this.escrituras++;
      this.archivo = { version: String(this.#ultimaVersion), contenido };
      return this.archivo.version;
    },
  };

  #verificar(token: string) {
    if (!this.tokensValidos.has(token)) throw new ErrorRemoto("no-autorizado");
  }
}

class FuenteDeTokensFalsa implements FuenteDeTokens {
  estado: SesionDrive["estado"] = "conectado";
  cuenta: Cuenta = CARLOS;
  token = "token-1";
  tokenAlRenovar: string | null = null;
  sinRed = false;
  pedidos = 0;
  desconexiones = 0;
  #enMemoria: string | null = null;

  #sesion(): SesionDrive {
    if (this.sinRed && (this.estado !== "conectado" || this.#enMemoria === null)) {
      return { estado: "error-pasajero" };
    }
    if (this.estado !== "conectado") {
      this.#enMemoria = null;
      return { estado: this.estado };
    }
    this.#enMemoria ??= this.token;
    return { estado: "conectado", accessToken: this.#enMemoria, cuenta: this.cuenta };
  }

  async obtener() {
    this.pedidos++;
    return this.#sesion();
  }

  async renovar() {
    this.pedidos++;
    this.#enMemoria = null;
    if (this.tokenAlRenovar !== null) this.token = this.tokenAlRenovar;
    return this.#sesion();
  }

  async desconectar() {
    if (this.sinRed || this.estado === "error-pasajero") return false;
    this.desconexiones++;
    this.#enMemoria = null;
    this.estado = "no-conectado";
    return true;
  }
}

class RelojFalso implements Reloj {
  #ms = Date.parse("2026-12-19T12:00:00.000Z");
  #programados: { cuando: number; fn: () => void }[] = [];

  ahora = () => this.#ms;

  programar = (fn: () => void, ms: number) => {
    const entrada = { cuando: this.#ms + ms, fn };
    this.#programados.push(entrada);
    return () => {
      this.#programados = this.#programados.filter((p) => p !== entrada);
    };
  };

  avanzar(ms: number) {
    const hasta = this.#ms + ms;
    for (;;) {
      const [siguiente] = this.#programados
        .filter((p) => p.cuando <= hasta)
        .sort((a, b) => a.cuando - b.cuando);
      if (!siguiente) break;
      this.#programados = this.#programados.filter((p) => p !== siguiente);
      this.#ms = siguiente.cuando;
      siguiente.fn();
    }
    this.#ms = hasta;
  }
}

class LocalStorageFalso {
  materias: unknown;
  registro: RegistroSincronizacion | null = null;
  #oyentes = new Set<{ origen: symbol; alCambiar: (evento: EventoAlmacen) => void }>();

  constructor(inicial: readonly MateriaAprobada[] = []) {
    this.materias = structuredClone(inicial);
  }

  pestanaProgreso(): Almacen {
    const id = Symbol("pestana");
    return {
      leer: () => structuredClone(this.materias),
      guardar: (valor) => {
        this.materias = structuredClone(valor);
        for (const entrada of this.#oyentes) {
          if (entrada.origen !== id) entrada.alCambiar({ key: CLAVES.materiasAprobadas });
        }
        return true;
      },
      escuchar: (alCambiar) => {
        this.#oyentes.add({ origen: id, alCambiar });
      },
    };
  }

  almacenamientoSincronizacion: AlmacenamientoSincronizacion = {
    leerRegistro: () => (this.registro ? structuredClone(this.registro) : null),
    guardarRegistro: (registro) => {
      this.registro = structuredClone(registro);
    },
    borrarRegistro: () => {
      this.registro = null;
    },
  };
}

function crearDispositivo(
  drive: DriveFalso,
  opciones: {
    materias?: readonly MateriaAprobada[];
    fuente?: FuenteDeTokensFalsa;
    reloj?: RelojFalso;
    local?: LocalStorageFalso;
    cuenta?: Cuenta;
  } = {},
) {
  const local = opciones.local ?? new LocalStorageFalso(opciones.materias ?? []);
  const fuente = opciones.fuente ?? new FuenteDeTokensFalsa();
  if (opciones.cuenta) fuente.cuenta = opciones.cuenta;
  const reloj = opciones.reloj ?? new RelojFalso();
  const progreso = new StoreProgreso(local.pestanaProgreso());
  progreso.cargar();
  const eventos: EventoMotor[] = [];

  const red = { cortada: false, pedidos: 0 };
  const conRed =
    <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
    async (...args: A): Promise<R> => {
      red.pedidos++;
      if (red.cortada) throw new ErrorRemoto("sin-conexion");
      return fn(...args);
    };

  const motor = crearMotorDeSincronizacion({
    remoto: { leer: conRed(drive.remoto.leer), escribir: conRed(drive.remoto.escribir) },
    progreso,
    almacenamiento: local.almacenamientoSincronizacion,
    fuenteDeTokens: fuente,
    reloj,
    alEvento: (evento) => eventos.push(evento),
  });

  return {
    motor,
    progreso,
    fuente,
    reloj,
    local,
    eventos,
    get estado() {
      return motor.actual().estado;
    },
    get materias() {
      return progreso.aprobadas;
    },
    get registro() {
      return local.registro;
    },
    get pedidosAGoogleDrive() {
      return red.pedidos;
    },
    cortarLaRed() {
      red.cortada = true;
      fuente.sinRed = true;
    },
    volverLaRed() {
      red.cortada = false;
      fuente.sinRed = false;
    },
    abrir: () => motor.alAbrirLaPagina(),
    volver: () => motor.alVolverALaPestana(),
    ocultar: () => motor.alOcultarseLaPestana(),
    recuperarLaConexion: () => motor.alRecuperarLaConexion(),
    aprobar: (indice: number, calificacion: number) =>
      progreso.cambiarCalificacion(CBC[indice].codigo, calificacion),
    quitarAprobacion: (indice: number) => progreso.cambiarCalificacion(CBC[indice].codigo, null),
    recibir: (materias: readonly MateriaAprobada[]) => progreso.reemplazar(materias),
    async esperar(ms: number) {
      reloj.avanzar(ms);
      await motor.esperar();
    },
  };
}

async function dosDispositivosSincronizados(
  inicial: readonly MateriaAprobada[] = aprobadas([0, 7]),
) {
  const drive = new DriveFalso();
  const compu = crearDispositivo(drive, { materias: inicial });
  await compu.abrir();
  const celular = crearDispositivo(drive);
  await celular.abrir();
  return { drive, compu, celular };
}

describe("primera conexión", () => {
  it("con Google Drive vacío sube el progreso del dispositivo y registra drive-conectado subido", async () => {
    const drive = new DriveFalso();
    const compu = crearDispositivo(drive, { materias: aprobadas([0, 8], [1, 9]) });

    await compu.abrir();

    expect(drive.materias).toEqual(aprobadas([0, 8], [1, 9]));
    expect(drive.escrituras).toBe(1);
    expect(compu.estado).toEqual({ tipo: "sincronizado" });
    expect(compu.motor.actual().cuenta).toEqual(CARLOS);
    expect(compu.registro?.base).toEqual(aprobadas([0, 8], [1, 9]));
    expect(compu.eventos).toEqual([{ tipo: "conectado", resultado: "subido" }]);
  });

  it("con dispositivo vacío baja el progreso de Google Drive sin volver a escribirlo", async () => {
    const drive = new DriveFalso();
    drive.plantarMaterias(aprobadas([0, 7], [2, 10]));
    const celular = crearDispositivo(drive);

    await celular.abrir();

    expect(celular.materias).toEqual(aprobadas([0, 7], [2, 10]));
    expect(drive.escrituras).toBe(0);
    expect(celular.estado).toEqual({ tipo: "sincronizado" });
    expect(celular.eventos).toEqual([{ tipo: "conectado", resultado: "bajado" }]);
  });

  it("cuando los dos lados ya son iguales no escribe en Google Drive y queda sincronizado", async () => {
    const drive = new DriveFalso();
    drive.plantarMaterias(aprobadas([0, 7], [1, 8]));
    const celular = crearDispositivo(drive, { materias: aprobadas([1, 8], [0, 7]) });

    await celular.abrir();

    expect(drive.escrituras).toBe(0);
    expect(celular.estado).toEqual({ tipo: "sincronizado" });
    expect(celular.eventos).toEqual([{ tipo: "conectado", resultado: "iguales" }]);
  });

  it("combina las materias de cada lado cuando no hay conflicto y sube el resultado", async () => {
    const drive = new DriveFalso();
    drive.plantarMaterias(aprobadas([0, 7], [1, 8]));
    const celular = crearDispositivo(drive, { materias: aprobadas([1, 8], [2, 9]) });

    await celular.abrir();

    expect(celular.materias).toEqual(aprobadas([1, 8], [2, 9], [0, 7]));
    expect(drive.materias).toEqual(aprobadas([1, 8], [2, 9], [0, 7]));
    expect(drive.escrituras).toBe(1);
    expect(celular.estado).toEqual({ tipo: "sincronizado" });
    expect(celular.eventos).toEqual([
      { tipo: "conectado", resultado: "combinado" },
      { tipo: "combinado", materias: 2 },
    ]);
  });

  it("en la primera conexión aplica lo combinado y recuerda el conflicto al recargar", async () => {
    const drive = new DriveFalso();
    drive.plantarMaterias(aprobadas([0, 7], [1, 8]));
    const celular = crearDispositivo(drive, { materias: aprobadas([0, 9], [2, 10]) });

    await celular.abrir();

    expect(drive.escrituras).toBe(0);
    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8]));
    expect(celular.materias).toEqual(expect.arrayContaining(aprobadas([0, 9], [2, 10], [1, 8])));
    expect(celular.estado).toEqual({
      tipo: "conflicto",
      conflictos: [{ codigo: CBC[0].codigo, dispositivo: 9, drive: 7 }],
    });
    expect(celular.eventos).toEqual([
      { tipo: "conectado", resultado: "conflicto" },
      { tipo: "conflicto", materias: 1 },
    ]);

    const recarga = crearDispositivo(drive, { local: celular.local });
    recarga.cortarLaRed();
    await recarga.abrir();
    expect(recarga.estado).toEqual(celular.estado);
    expect(recarga.eventos).toEqual([]);
  });

  it("al conectar otra cuenta de Google combina contra una base vacía sin usar la base anterior", async () => {
    const driveAna = new DriveFalso();
    const dispositivo = crearDispositivo(driveAna, {
      materias: aprobadas([0, 7], [1, 8]),
      cuenta: CARLOS,
    });
    await dispositivo.abrir();

    dispositivo.quitarAprobacion(1);

    const driveIrene = new DriveFalso();
    driveIrene.plantarMaterias(aprobadas([1, 8], [2, 9]));
    const conIrene = crearDispositivo(driveIrene, {
      local: dispositivo.local,
      cuenta: IRENE,
    });

    await conIrene.abrir();

    expect(conIrene.materias).toEqual(aprobadas([0, 7], [1, 8], [2, 9]));
    expect(driveIrene.materias).toEqual(aprobadas([0, 7], [1, 8], [2, 9]));
    expect(conIrene.registro?.cuenta).toEqual(IRENE);
    expect(conIrene.estado).toEqual({ tipo: "sincronizado" });
    expect(conIrene.eventos).toEqual([
      { tipo: "conectado", resultado: "combinado" },
      { tipo: "combinado", materias: 3 },
    ]);
  });
});

describe("mantenerse al día entre dispositivos", () => {
  it("un cambio en un dispositivo llega al otro al abrir la página o volver a la pestaña", async () => {
    const { compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));

    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    await celular.volver();
    expect(celular.materias).toEqual(aprobadas([0, 7], [1, 9]));

    compu.aprobar(1, 10);
    compu.quitarAprobacion(0);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    await celular.abrir();
    expect(celular.materias).toEqual(aprobadas([1, 10]));
  });

  it("varios cambios seguidos generan una sola escritura a los ~2 s del último cambio", async () => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    const escriturasIniciales = drive.escrituras;

    compu.aprobar(1, 6);
    await compu.esperar(DEBOUNCE_SUBIDA_MS - 500);
    compu.aprobar(1, 8);
    await compu.esperar(DEBOUNCE_SUBIDA_MS - 500);
    compu.aprobar(2, 10);

    await compu.esperar(DEBOUNCE_SUBIDA_MS - 1);
    expect(drive.escrituras).toBe(escriturasIniciales);

    await compu.esperar(1);
    expect(drive.escrituras).toBe(escriturasIniciales + 1);
    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8], [2, 10]));
  });

  it("sube enseguida al ocultarse la pestaña y no repite la subida al vencer el debounce", async () => {
    const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    const escriturasIniciales = drive.escrituras;
    const descargasIniciales = drive.descargas;

    compu.aprobar(1, 8);
    await compu.esperar(300);
    expect(drive.escrituras).toBe(escriturasIniciales);

    await compu.ocultar();
    expect(drive.escrituras).toBe(escriturasIniciales + 1);
    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8]));
    expect(drive.descargas).toBe(descargasIniciales);

    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    expect(drive.escrituras).toBe(escriturasIniciales + 1);

    await celular.volver();
    expect(celular.materias).toEqual(aprobadas([0, 7], [1, 8]));
  });

  it("ocultar la pestaña sin cambios pendientes no consulta Google Drive", async () => {
    const { drive, compu } = await dosDispositivosSincronizados();
    const lecturasAntes = drive.lecturas;

    await compu.ocultar();

    expect(drive.lecturas).toBe(lecturasAntes);
  });

  it("combina automáticamente cambios en materias distintas entre dos dispositivos", async () => {
    const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7], [1, 6]));
    compu.eventos.length = 0;
    celular.eventos.length = 0;

    compu.aprobar(2, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    celular.aprobar(0, 10);
    celular.quitarAprobacion(1);
    celular.aprobar(3, 8);
    await celular.esperar(DEBOUNCE_SUBIDA_MS);

    const esperado = aprobadas([0, 10], [3, 8], [2, 9]);
    expect(celular.materias).toEqual(esperado);
    expect(drive.materias).toEqual(esperado);
    expect(celular.estado).toEqual({ tipo: "sincronizado" });
    expect(celular.eventos).toEqual([{ tipo: "combinado", materias: 4 }]);

    await compu.volver();
    expect(compu.materias).toEqual(esperado);
  });

  it("si los dos dispositivos cambiaron la misma materia de forma distinta, no escribe nada y pausa", async () => {
    const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));

    compu.aprobar(0, 8);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    const escriturasAntes = drive.escrituras;

    celular.aprobar(0, 10);
    await celular.esperar(DEBOUNCE_SUBIDA_MS);

    expect(drive.escrituras).toBe(escriturasAntes);
    expect(drive.materias).toEqual(aprobadas([0, 8]));
    expect(celular.materias).toEqual(aprobadas([0, 10]));
    expect(celular.estado).toEqual({
      tipo: "conflicto",
      conflictos: [{ codigo: CBC[0].codigo, dispositivo: 10, drive: 8 }],
    });

    celular.aprobar(1, 9);
    await celular.esperar(DEBOUNCE_SUBIDA_MS);
    await celular.ocultar();
    expect(drive.escrituras).toBe(escriturasAntes);
    expect(celular.materias).toEqual(aprobadas([0, 10], [1, 9]));
  });

  it("Recibir y Revertir se suben a Google Drive y llegan al otro dispositivo", async () => {
    const { compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    const anterior = compu.materias;

    compu.recibir(aprobadas([2, 9], [3, 10]));
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    await celular.volver();
    expect(celular.materias).toEqual(aprobadas([2, 9], [3, 10]));

    compu.recibir(anterior);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    await celular.volver();
    expect(celular.materias).toEqual(aprobadas([0, 7]));
  });

  it("descarta materias desconocidas y calificaciones inválidas al bajar de Google Drive", async () => {
    const drive = new DriveFalso();
    drive.plantar({
      formato: FORMATO_ARCHIVO,
      modificado: "2026-12-19T10:00:00.000Z",
      materias: [
        { codigo: MATERIAS[0].codigo, calificacion: 7 },
        { codigo: "NO-EXISTE", calificacion: 8 },
        { codigo: MATERIAS[1].codigo, calificacion: 3 },
        { codigo: MATERIAS[2].codigo, calificacion: 7.5 },
        { codigo: MATERIAS[3].codigo, calificacion: "9" },
        { codigo: MATERIAS[4].codigo, calificacion: 10 },
      ],
    });
    const celular = crearDispositivo(drive);

    await celular.abrir();

    expect(celular.materias).toEqual([
      { codigo: MATERIAS[0].codigo, calificacion: 7 },
      { codigo: MATERIAS[4].codigo, calificacion: 10 },
    ]);
  });

  it("convive con otra pestaña leyendo su estado de localStorage en cada sincronización", async () => {
    const drive = new DriveFalso();
    const localCompartido = new LocalStorageFalso(aprobadas([0, 7]));
    const pestanaA = crearDispositivo(drive, { local: localCompartido });
    const pestanaB = crearDispositivo(drive, { local: localCompartido });

    await pestanaA.abrir();
    await pestanaB.abrir();

    pestanaA.aprobar(1, 9);
    await pestanaA.esperar(DEBOUNCE_SUBIDA_MS);
    const escriturasTrasA = drive.escrituras;

    await pestanaB.volver();
    expect(drive.escrituras).toBe(escriturasTrasA);
    expect(pestanaB.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(pestanaB.estado).toEqual({ tipo: "sincronizado" });
  });

  it("un cambio en una pestaña abierta antes de conectar Google Drive se sube y no se pierde", async () => {
    const drive = new DriveFalso();
    const localCompartido = new LocalStorageFalso(aprobadas([0, 7]));
    const fuenteCompartida = new FuenteDeTokensFalsa();
    fuenteCompartida.estado = "no-conectado";
    const pestanaB = crearDispositivo(drive, { local: localCompartido, fuente: fuenteCompartida });
    await pestanaB.abrir();

    fuenteCompartida.estado = "conectado";
    const pestanaA = crearDispositivo(drive, { local: localCompartido, fuente: fuenteCompartida });
    await pestanaA.abrir();
    const celular = crearDispositivo(drive);
    await celular.abrir();

    pestanaB.aprobar(1, 9);
    await pestanaB.esperar(DEBOUNCE_SUBIDA_MS);
    celular.aprobar(2, 8);
    await celular.esperar(DEBOUNCE_SUBIDA_MS);
    await pestanaA.volver();

    expect(pestanaA.materias).toEqual(aprobadas([0, 7], [2, 8], [1, 9]));
    expect(drive.materias).toEqual(aprobadas([0, 7], [2, 8], [1, 9]));
  });

  it("si otra pestaña desconectó la cuenta, al volver a esta pestaña pasa a no-conectado", async () => {
    const drive = new DriveFalso();
    const localCompartido = new LocalStorageFalso(aprobadas([0, 7]));
    const fuenteCompartida = new FuenteDeTokensFalsa();
    const pestanaA = crearDispositivo(drive, { local: localCompartido, fuente: fuenteCompartida });
    const pestanaB = crearDispositivo(drive, { local: localCompartido, fuente: fuenteCompartida });

    await pestanaA.abrir();
    await pestanaB.abrir();

    expect(await pestanaA.motor.desconectar()).toBe(true);
    await pestanaB.volver();

    expect(pestanaB.estado).toEqual({ tipo: "no-conectado" });
    expect(pestanaB.motor.actual().cuenta).toBeNull();
  });

  it("informa el estado sincronizando mientras habla con Google Drive y luego sincronizado", async () => {
    const drive = new DriveFalso();
    const compu = crearDispositivo(drive, { materias: aprobadas([0, 7]) });
    const estados: string[] = [];
    compu.motor.suscribir((instantanea) => estados.push(instantanea.estado.tipo));

    await compu.abrir();

    expect(estados).toEqual(["iniciando", "sincronizando", "sincronizado"]);
  });

  it("si llega un cambio mientras se sube otro, guarda la base correcta y sube el nuevo después", async () => {
    const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));

    compu.aprobar(1, 8);
    drive.antesDeEscribir = () => {
      compu.aprobar(2, 9);
    };
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8]));
    expect(compu.registro?.base).toEqual(aprobadas([0, 7], [1, 8]));
    expect(compu.registro?.cambiosPendientes).toBe(true);

    celular.aprobar(3, 10);
    await celular.esperar(DEBOUNCE_SUBIDA_MS);

    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8], [2, 9], [3, 10]));
    expect(compu.materias).toEqual(aprobadas([0, 7], [1, 8], [2, 9], [3, 10]));
  });

  it("renueva el access token una vez si Google Drive responde 401", async () => {
    const drive = new DriveFalso();
    drive.tokensValidos = new Set(["token-2"]);
    const fuente = new FuenteDeTokensFalsa();
    fuente.token = "token-1";
    const compu = crearDispositivo(drive, { materias: aprobadas([0, 8]), fuente });

    fuente.tokenAlRenovar = "token-2";

    await compu.abrir();

    expect(drive.materias).toEqual(aprobadas([0, 8]));
    expect(compu.estado).toEqual({ tipo: "sincronizado" });
  });
});

describe("sin conexión", () => {
  it("un cambio sin conexión queda pendiente en el dispositivo y se sube al recuperar la conexión", async () => {
    const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));

    compu.cortarLaRed();
    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    expect(compu.estado).toEqual({ tipo: "sin-conexion" });
    expect(compu.motor.actual().cuenta).toEqual(CARLOS);
    expect(compu.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(compu.registro?.cambiosPendientes).toBe(true);
    expect(drive.materias).toEqual(aprobadas([0, 7]));

    compu.volverLaRed();
    await compu.recuperarLaConexion();

    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(compu.estado).toEqual({ tipo: "sincronizado" });
    expect(compu.registro?.cambiosPendientes).toBe(false);
    await celular.volver();
    expect(celular.materias).toEqual(aprobadas([0, 7], [1, 9]));
  });

  it("los cambios pendientes y la cuenta sincronizada sobreviven a una recarga sin conexión", async () => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    compu.cortarLaRed();
    compu.aprobar(1, 9);
    await compu.ocultar();
    compu.motor.detener();

    const recargada = crearDispositivo(drive, { local: compu.local });
    recargada.cortarLaRed();
    await recargada.abrir();

    expect(recargada.estado).toEqual({ tipo: "sin-conexion" });
    expect(recargada.motor.actual().cuenta).toEqual(CARLOS);
    expect(recargada.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(drive.materias).toEqual(aprobadas([0, 7]));

    recargada.volverLaRed();
    await recargada.recuperarLaConexion();

    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(recargada.estado).toEqual({ tipo: "sincronizado" });
  });

  it("no reintenta con temporizador: sin un momento de sincronización no vuelve a consultar Google Drive", async () => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    compu.cortarLaRed();
    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    const pedidosTrasFallar = compu.pedidosAGoogleDrive;

    await compu.esperar(60 * 60 * 1000);
    compu.volverLaRed();
    await compu.esperar(60 * 60 * 1000);

    expect(compu.pedidosAGoogleDrive).toBe(pedidosTrasFallar);
    expect(drive.materias).toEqual(aprobadas([0, 7]));
    expect(compu.estado).toEqual({ tipo: "sin-conexion" });
  });

  it("al recuperar la conexión sin nada pendiente ni una sincronización fallida no consulta Google Drive", async () => {
    const { compu } = await dosDispositivosSincronizados();
    const pedidosAntes = compu.pedidosAGoogleDrive;

    await compu.recuperarLaConexion();

    expect(compu.pedidosAGoogleDrive).toBe(pedidosAntes);
    expect(compu.estado).toEqual({ tipo: "sincronizado" });
  });

  it("al recuperar la conexión tras una sincronización fallida baja lo último de Google Drive", async () => {
    const { compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    celular.cortarLaRed();
    await celular.volver();
    expect(celular.estado).toEqual({ tipo: "sin-conexion" });

    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    celular.volverLaRed();
    await celular.recuperarLaConexion();

    expect(celular.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(celular.estado).toEqual({ tipo: "sincronizado" });
  });

  type Dispositivo = ReturnType<typeof crearDispositivo>;

  it.each<
    [momento: string, sincronizar: (d: Dispositivo) => Promise<void>, esperado: MateriaAprobada[]]
  >([
    ["al volver a la pestaña", (d) => d.volver(), aprobadas([0, 7], [1, 9])],
    ["al ocultarse la pestaña", (d) => d.ocultar(), aprobadas([0, 7], [1, 9])],
    ["al recuperar la conexión", (d) => d.recuperarLaConexion(), aprobadas([0, 7], [1, 9])],
    [
      "con el próximo cambio",
      (d) => {
        d.aprobar(2, 8);
        return d.esperar(DEBOUNCE_SUBIDA_MS);
      },
      aprobadas([0, 7], [1, 9], [2, 8]),
    ],
  ])("los cambios hechos sin conexión se suben %s", async (_, sincronizar, esperado) => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    compu.cortarLaRed();
    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    compu.volverLaRed();

    await sincronizar(compu);

    expect(drive.materias).toEqual(esperado);
    expect(compu.estado).toEqual({ tipo: "sincronizado" });
  });

  it("los cambios hechos sin conexión se suben al abrir la página si se recarga ya con conexión", async () => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));
    compu.cortarLaRed();
    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    compu.motor.detener();

    const recargada = crearDispositivo(drive, { local: compu.local });
    await recargada.abrir();

    expect(drive.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(recargada.estado).toEqual({ tipo: "sincronizado" });
    expect(recargada.registro?.cambiosPendientes).toBe(false);
  });
});

describe("protección ante archivos inesperados", () => {
  it("no pisa un archivo con un formato más nuevo ni un archivo ilegible", async () => {
    const drive = new DriveFalso();
    const futuro = { formato: FORMATO_ARCHIVO + 1, modificado: null, materias: aprobadas([0, 7]) };
    drive.plantar(futuro);
    const compu = crearDispositivo(drive, { materias: aprobadas([1, 9]) });

    await compu.abrir();
    compu.aprobar(2, 8);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    expect(drive.contenido).toEqual(futuro);
    expect(drive.escrituras).toBe(0);
    expect(compu.estado).toEqual({ tipo: "formato-nuevo" });

    drive.archivo = { version: "200", contenido: "{roto" };
    await compu.abrir();
    expect(drive.archivo).toEqual({ version: "200", contenido: "{roto" });
    expect(drive.escrituras).toBe(0);
    expect(compu.estado).toEqual({ tipo: "archivo-ilegible" });
  });
});

describe("estudiante que nunca conectó Google Drive y desconexión", () => {
  it("si nunca conectó, no escribe en localStorage ni consulta Google Drive al usar la app", async () => {
    const drive = new DriveFalso();
    const fuente = new FuenteDeTokensFalsa();
    fuente.estado = "no-conectado";
    const compu = crearDispositivo(drive, { fuente });

    await compu.abrir();
    const pedidosIniciales = fuente.pedidos;

    compu.aprobar(0, 7);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);
    await compu.volver();
    await compu.ocultar();

    expect(compu.estado).toEqual({ tipo: "no-conectado" });
    expect(compu.registro).toBeNull();
    expect(fuente.pedidos).toBe(pedidosIniciales);
    expect(drive.lecturas).toBe(0);
    expect(drive.escrituras).toBe(0);
  });

  it("si nunca conectó y falla la consulta de sesión, sigue en no-conectado", async () => {
    const fuente = new FuenteDeTokensFalsa();
    fuente.estado = "error-pasajero";
    const compu = crearDispositivo(new DriveFalso(), { fuente });

    await compu.abrir();

    expect(compu.estado).toEqual({ tipo: "no-conectado" });
    expect(compu.registro).toBeNull();
  });

  it("al desconectar borra el registro de sincronización pero conserva el progreso local y el de Google Drive", async () => {
    const { drive, compu } = await dosDispositivosSincronizados(aprobadas([0, 7]));

    expect(await compu.motor.desconectar()).toBe(true);
    compu.aprobar(1, 9);
    await compu.esperar(DEBOUNCE_SUBIDA_MS);

    expect(compu.estado).toEqual({ tipo: "no-conectado" });
    expect(compu.motor.actual().cuenta).toBeNull();
    expect(compu.registro).toBeNull();
    expect(compu.materias).toEqual(aprobadas([0, 7], [1, 9]));
    expect(drive.materias).toEqual(aprobadas([0, 7]));
  });
});

it("pausa todo intercambio y aplica juntas las elecciones con los cambios de la pausa", async () => {
  const { drive, compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7], [1, 7]));
  compu.quitarAprobacion(0);
  compu.aprobar(1, 9);
  await compu.ocultar();
  celular.aprobar(0, 8);
  celular.aprobar(1, 10);
  await celular.volver();
  const pedidos = celular.pedidosAGoogleDrive;
  celular.aprobar(2, 6);
  await celular.volver();
  await celular.recuperarLaConexion();
  await celular.ocultar();
  expect(celular.pedidosAGoogleDrive).toBe(pedidos);
  expect(celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive" })).toBeTruthy();
  expect(celular.materias).toEqual(aprobadas([0, 8], [1, 10], [2, 6]));
  expect(
    celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive", [CBC[1].codigo]: "dispositivo" }),
  ).toBeNull();
  await celular.motor.esperar();
  await compu.volver();
  expect(celular.materias).toEqual(aprobadas([1, 10], [2, 6]));
  expect(drive.materias).toEqual(celular.materias);
  expect(compu.materias).toEqual(celular.materias);
  expect(celular.eventos.at(-1)).toEqual({ tipo: "conflicto-resuelto", dispositivo: 1, drive: 1 });
});

it("revertir restaura las materias elegidas sin borrar cambios posteriores y dura una visita", async () => {
  const drive = new DriveFalso();
  drive.plantarMaterias(aprobadas([0, 7]));
  const celular = crearDispositivo(drive, { materias: aprobadas([0, 9]) });
  await celular.abrir();
  celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive" });
  await celular.motor.esperar();
  expect(celular.materias).toEqual(aprobadas([0, 7]));
  expect(crearDispositivo(drive, { local: celular.local }).motor.puedeRevertir()).toBe(false);
  celular.aprobar(1, 8);
  expect(celular.motor.revertirConflicto()).toBeNull();
  await celular.motor.esperar();
  expect(celular.motor.puedeRevertir()).toBe(false);
  expect(drive.materias).toEqual(expect.arrayContaining(aprobadas([0, 9], [1, 8])));
  expect(celular.eventos.at(-1)).toEqual({ tipo: "conflicto-revertido" });
});

it("al volver a la pestaña reconoce la resolución de otra pestaña y reanuda las subidas", async () => {
  const drive = new DriveFalso();
  drive.plantarMaterias(aprobadas([0, 7]));
  const primera = crearDispositivo(drive, { materias: aprobadas([0, 9]) });
  await primera.abrir();
  const segunda = crearDispositivo(drive, { local: primera.local });
  await segunda.abrir();
  primera.motor.resolverConflicto({ [CBC[0].codigo]: "drive" });
  await primera.motor.esperar();
  await segunda.volver();
  expect(segunda.estado.tipo).toBe("sincronizado");
  segunda.aprobar(1, 8);
  await segunda.ocultar();
  expect(drive.materias).toEqual(aprobadas([0, 7], [1, 8]));
});

it("Revertir recupera lo descartado de Google Drive y respeta una edición posterior", async () => {
  const drive = new DriveFalso();
  drive.plantarMaterias(aprobadas([0, 7], [1, 6]));
  const celular = crearDispositivo(drive, { materias: aprobadas([0, 9], [1, 8]) });
  await celular.abrir();
  celular.motor.resolverConflicto({ [CBC[0].codigo]: "dispositivo", [CBC[1].codigo]: "drive" });
  await celular.motor.esperar();
  celular.aprobar(1, 10);
  expect(celular.motor.revertirConflicto()).toBeNull();
  await celular.motor.esperar();
  expect(drive.materias).toEqual(expect.arrayContaining(aprobadas([0, 7], [1, 10])));
});

it("deja de pedir una elección si se igualan las calificaciones durante la pausa", async () => {
  const drive = new DriveFalso();
  drive.plantarMaterias(aprobadas([0, 7], [1, 6]));
  const celular = crearDispositivo(drive, { materias: aprobadas([0, 9], [1, 8]) });
  await celular.abrir();
  celular.aprobar(0, 7);
  expect(celular.estado).toEqual({
    tipo: "conflicto",
    conflictos: [{ codigo: CBC[1].codigo, dispositivo: 8, drive: 6 }],
  });

  const estados: string[] = [];
  celular.motor.suscribir((instantanea) => estados.push(instantanea.estado.tipo));
  estados.length = 0;

  celular.aprobar(1, 6);
  expect(celular.estado.tipo).toBe("sincronizado");
  await celular.esperar(DEBOUNCE_SUBIDA_MS - 1);
  expect(estados).toEqual(["sincronizado"]);

  await celular.esperar(1);
  expect(estados).toEqual(["sincronizado", "sincronizando", "sincronizado"]);
  expect(celular.estado.tipo).toBe("sincronizado");
  expect(drive.escrituras).toBe(0);
});

it("deja de ofrecer revertir y notifica a suscriptores si el estudiante edita la materia resuelta", async () => {
  const drive = new DriveFalso();
  drive.plantarMaterias(aprobadas([0, 7]));
  const celular = crearDispositivo(drive, { materias: aprobadas([0, 9]) });
  await celular.abrir();
  celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive" });
  await celular.motor.esperar();
  expect(celular.motor.puedeRevertir()).toBe(true);

  const puedeRevertirNotificado: boolean[] = [];
  celular.motor.suscribir(() => puedeRevertirNotificado.push(celular.motor.puedeRevertir()));
  puedeRevertirNotificado.length = 0;

  celular.aprobar(0, 10);

  expect(celular.motor.puedeRevertir()).toBe(false);
  expect(puedeRevertirNotificado).toEqual([false]);
});

it("deja de ofrecer revertir si otro dispositivo cambia la materia resuelta y se baja", async () => {
  const { compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7]));
  compu.aprobar(0, 8);
  await compu.ocultar();
  celular.aprobar(0, 9);
  await celular.volver();
  celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive" });
  await celular.motor.esperar();
  expect(celular.motor.puedeRevertir()).toBe(true);

  await compu.volver();
  compu.aprobar(0, 10);
  await compu.ocultar();
  await celular.volver();

  expect(celular.materias).toEqual(aprobadas([0, 10]));
  expect(celular.motor.puedeRevertir()).toBe(false);
});

it("deja de ofrecer revertir si aparece un nuevo conflicto", async () => {
  const { compu, celular } = await dosDispositivosSincronizados(aprobadas([0, 7], [1, 6]));
  compu.aprobar(0, 8);
  await compu.ocultar();
  celular.aprobar(0, 9);
  await celular.volver();
  celular.motor.resolverConflicto({ [CBC[0].codigo]: "drive" });
  await celular.motor.esperar();
  expect(celular.motor.puedeRevertir()).toBe(true);

  compu.aprobar(1, 10);
  await compu.ocultar();
  celular.aprobar(1, 5);
  await celular.volver();

  expect(celular.estado.tipo).toBe("conflicto");
  expect(celular.motor.puedeRevertir()).toBe(false);
});
