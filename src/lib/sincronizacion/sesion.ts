// Sesión de Google Drive del lado del navegador (ver ADR 0002). Pide access tokens a `/api/token`
// y los guarda solo en memoria: nunca van a localStorage, sessionStorage ni cookies legibles.
// También define el protocolo que comparten el navegador y el Worker: rutas, marca y respuestas.

export const RUTAS_API = {
  login: "/api/login",
  callback: "/api/callback",
  token: "/api/token",
  logout: "/api/logout",
} as const;

/** Marca en la URL con la que el callback vuelve a la app (`?drive=conectado`, por ejemplo). */
export const MARCA_DRIVE = "drive";

const AVISOS_DRIVE = ["error", "sin-permiso", "cancelado"] as const;

/**
 * Lo que informa la marca cuando la conexión no se completó: un fallo, que el estudiante desmarcó
 * el permiso de Drive, o que canceló en la pantalla de Google.
 */
export type AvisoDrive = (typeof AVISOS_DRIVE)[number];

/** El aviso de la marca de la URL, o `null` si la conexión se completó o la marca no se reconoce. */
export const leerAvisoDrive = (marca: string | null): AvisoDrive | null =>
  AVISOS_DRIVE.find((aviso) => aviso === marca) ?? null;

export type Cuenta = {
  id: string;
  nombre: string;
  email: string;
  foto: string | null;
};

/** El cuerpo de `/api/token`: la sesión abierta, o por qué no hay una. */
export type RespuestaToken =
  | { accessToken: string; expiresIn: number; cuenta: Cuenta }
  | { estado: "no-conectado" | "sesion-cerrada" | "error" };

export type SesionDrive =
  | { estado: "conectado"; accessToken: string; cuenta: Cuenta }
  /** Este dispositivo no tiene sesión (nunca conectó, o desconectó). */
  | { estado: "no-conectado" }
  /** Google revocó o venció la sesión, o la cookie no se pudo leer: hay que reconectar. */
  | { estado: "sesion-cerrada" }
  /** Sin red, o el Worker o Google fallaron: se puede reintentar más tarde. */
  | { estado: "error-pasajero" };

export type EstadoSesion = SesionDrive["estado"];

/** Sin sesión que sirva: el estudiante tiene que conectar (o reconectar) su cuenta. */
export const requiereConectar = (estado: EstadoSesion) =>
  estado === "no-conectado" || estado === "sesion-cerrada";

export type FuenteDeTokens = {
  /** El access token en memoria si sigue vigente; si no, uno nuevo del Worker. */
  obtener(): Promise<SesionDrive>;
  /** Siempre pide uno nuevo, por ejemplo cuando Drive responde 401. */
  renovar(): Promise<SesionDrive>;
  /** Revoca la sesión en el Worker. `false` si no se pudo (sin red): la sesión sigue. */
  desconectar(): Promise<boolean>;
};

/** El `fetch` del navegador, inyectado para probar los clientes HTTP con fakes. */
export type ConFetch = {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
};

type Dependencias = ConFetch & {
  /** Milisegundos, como `Date.now`. */
  ahora: () => number;
};

/** Se pide un token nuevo un minuto antes de que venza el anterior. */
const MARGEN_MS = 60_000;

function esCuenta(valor: unknown): valor is Cuenta {
  if (typeof valor !== "object" || valor === null) return false;
  const c = valor as Record<string, unknown>;
  return (
    typeof c.id === "string" &&
    typeof c.nombre === "string" &&
    typeof c.email === "string" &&
    (typeof c.foto === "string" || c.foto === null)
  );
}

export function crearFuenteDeTokens({ fetch, ahora }: Dependencias): FuenteDeTokens {
  let vigente: { sesion: SesionDrive & { estado: "conectado" }; vence: number } | null = null;
  let enCurso: Promise<SesionDrive> | null = null;

  async function pedir(): Promise<SesionDrive> {
    let respuesta: Response;
    let cuerpo: Record<string, unknown>;
    try {
      respuesta = await fetch(RUTAS_API.token, { credentials: "same-origin", cache: "no-store" });
      cuerpo = (await respuesta.json()) as Record<string, unknown>;
    } catch {
      return { estado: "error-pasajero" };
    }
    if (respuesta.ok && typeof cuerpo.accessToken === "string" && esCuenta(cuerpo.cuenta)) {
      const sesion = {
        estado: "conectado" as const,
        accessToken: cuerpo.accessToken,
        cuenta: cuerpo.cuenta,
      };
      vigente = { sesion, vence: ahora() + (Number(cuerpo.expiresIn) || 3600) * 1000 - MARGEN_MS };
      return sesion;
    }
    vigente = null;
    const estado = cuerpo.estado;
    if (respuesta.status === 401 && (estado === "sesion-cerrada" || estado === "no-conectado")) {
      return { estado };
    }
    // Cualquier otra respuesta (`{ estado: "error" }`, un 5xx, algo ilegible) es pasajera.
    return { estado: "error-pasajero" };
  }

  function renovar() {
    vigente = null;
    enCurso ??= pedir().finally(() => (enCurso = null));
    return enCurso;
  }

  return {
    async obtener() {
      if (vigente && ahora() < vigente.vence) return vigente.sesion;
      return renovar();
    },
    renovar,
    async desconectar() {
      try {
        const respuesta = await fetch(RUTAS_API.logout, {
          method: "POST",
          credentials: "same-origin",
        });
        if (!respuesta.ok) return false;
      } catch {
        return false;
      }
      vigente = null;
      return true;
    },
  };
}

/** La fuente de tokens de la app: una sola por pestaña, para que el token en memoria se comparta. */
export const fuenteDeTokens = crearFuenteDeTokens({
  fetch: (url, init) => fetch(url, init),
  ahora: () => Date.now(),
});
