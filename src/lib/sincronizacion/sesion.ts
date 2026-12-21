export const RUTAS_API = {
  login: "/api/login",
  callback: "/api/callback",
  token: "/api/token",
  logout: "/api/logout",
} as const;

export const MARCA_DRIVE = "drive";

const AVISOS_DRIVE = ["error", "sin-permiso", "cancelado"] as const;

export type AvisoDrive = (typeof AVISOS_DRIVE)[number];

export const leerAvisoDrive = (marca: string | null): AvisoDrive | null =>
  AVISOS_DRIVE.find((aviso) => aviso === marca) ?? null;

export type Cuenta = {
  id: string;
  nombre: string;
  email: string;
  foto: string | null;
};

export type RespuestaToken =
  | { accessToken: string; expiresIn: number; cuenta: Cuenta }
  | { estado: "no-conectado" | "sesion-cerrada" | "error" };

export type SesionDrive =
  | { estado: "conectado"; accessToken: string; cuenta: Cuenta }
  | { estado: "no-conectado" }
  | { estado: "sesion-cerrada" }
  | { estado: "error-pasajero" };

export type FuenteDeTokens = {
  obtener(): Promise<SesionDrive>;
  renovar(): Promise<SesionDrive>;
  desconectar(): Promise<boolean>;
};

export type ConFetch = {
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
};

type Dependencias = ConFetch & {
  ahora: () => number;
};

const MARGEN_MS = 60_000;

export function esCuenta(valor: unknown): valor is Cuenta {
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

export const fuenteDeTokens = crearFuenteDeTokens({
  fetch: (url, init) => fetch(url, init),
  ahora: () => Date.now(),
});
