// Rutas de autenticación del Worker (ver ADR 0002). Sin estado: el refresh token vive cifrado en
// una cookie del propio estudiante y el Worker nunca ve el progreso.

import {
  type AvisoDrive,
  type Cuenta,
  MARCA_DRIVE,
  type RespuestaToken,
  RUTAS_API,
} from "../lib/sincronizacion/sesion.js";

export type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  /** Base64 de 32 bytes aleatorios: la clave AES-GCM de la cookie de sesión. */
  SESSION_COOKIE_KEY: string;
  /** Origen público de la app; en desarrollo local, el del servidor de Vite. */
  APP_ORIGIN?: string;
};

export type Dependencias = {
  /** El `fetch` hacia Google; los tests inyectan un Google falso. */
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
};

const AUTORIZAR = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const USERINFO = "https://openidconnect.googleapis.com/v1/userinfo";
const REVOCAR = "https://oauth2.googleapis.com/revoke";
const SCOPE_DRIVE = "https://www.googleapis.com/auth/drive.appdata";
const SCOPES = `openid email profile ${SCOPE_DRIVE}`;
const PATH_COOKIES = "/api";
/** El `state` de OAuth y el verificador PKCE, mientras el estudiante está en Google. */
const COOKIE_OAUTH = "drive_oauth";
/** El refresh token cifrado. */
const COOKIE_SESION = "drive_session";
/** 400 días: el máximo que aceptan los navegadores. Se renueva con cada uso. */
const DURACION_SESION = 400 * 24 * 60 * 60;
const DURACION_OAUTH = 600;

function origenDe(request: Request, env: Env) {
  return env.APP_ORIGIN ?? new URL(request.url).origin;
}

/** Toda respuesta de `/api`: nunca se cachea y puede fijar o borrar cookies. */
function responder(
  cuerpo: BodyInit | null,
  status: number,
  { headers = {}, cookies = [] }: { headers?: Record<string, string>; cookies?: string[] } = {},
) {
  const h = new Headers({ ...headers, "Cache-Control": "no-store" });
  for (const cookie of cookies) h.append("Set-Cookie", cookie);
  return new Response(cuerpo, { status, headers: h });
}

function redirigir(destino: string, cookies: string[] = []) {
  return responder(null, 302, { headers: { Location: destino }, cookies });
}

function json(cuerpo: RespuestaToken, status: number, cookies: string[] = []) {
  return responder(JSON.stringify(cuerpo), status, {
    headers: { "Content-Type": "application/json" },
    cookies,
  });
}

function cookie(nombre: string, valor: string, maxAge: number) {
  return `${nombre}=${valor}; Path=${PATH_COOKIES}; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

const borrarCookie = (nombre: string) => cookie(nombre, "", 0);

function leerCookie(request: Request, nombre: string) {
  for (const par of (request.headers.get("Cookie") ?? "").split(";")) {
    const i = par.indexOf("=");
    if (i !== -1 && par.slice(0, i).trim() === nombre) return par.slice(i + 1).trim();
  }
  return null;
}

export const aBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const deBase64 = (texto: string) =>
  Uint8Array.from(atob(texto.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function clave(env: Env) {
  return crypto.subtle.importKey("raw", deBase64(env.SESSION_COOKIE_KEY), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

/** Cifra el refresh token como `base64url(iv | texto cifrado)`. */
async function cifrar(texto: string, env: Env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cifrado = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await clave(env),
      new TextEncoder().encode(texto),
    ),
  );
  const salida = new Uint8Array(iv.length + cifrado.length);
  salida.set(iv);
  salida.set(cifrado, iv.length);
  return aBase64Url(salida);
}

/** `null` si la cookie está adulterada o no se puede descifrar. */
async function descifrar(valor: string, env: Env) {
  try {
    const bytes = deBase64(valor);
    if (bytes.length <= 12) return null;
    const plano = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes.slice(0, 12) },
      await clave(env),
      bytes.slice(12),
    );
    return new TextDecoder().decode(plano);
  } catch {
    return null;
  }
}

function cuentaDe(datos: Record<string, unknown>): Cuenta {
  const texto = (valor: unknown) => (typeof valor === "string" ? valor : "");
  return {
    id: texto(datos.sub),
    nombre: texto(datos.name),
    email: texto(datos.email),
    foto: texto(datos.picture) || null,
  };
}

/**
 * Lee las claims del id_token sin verificar la firma: llegó directo de Google por TLS y
 * autenticado con el client secret, que es lo que Google admite para este caso.
 */
function claimsDe(idToken: unknown, env: Env) {
  if (typeof idToken !== "string") return null;
  try {
    const claims = JSON.parse(new TextDecoder().decode(deBase64(idToken.split(".")[1] ?? "")));
    if (
      claims?.aud !== env.GOOGLE_CLIENT_ID ||
      typeof claims?.sub !== "string" ||
      typeof claims?.email !== "string"
    ) {
      return null;
    }
    return claims as Record<string, unknown>;
  } catch {
    return null;
  }
}

function bytesAleatorios(cantidad: number) {
  return aBase64Url(crypto.getRandomValues(new Uint8Array(cantidad)));
}

export async function desafioPkce(verificador: string) {
  const resumen = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificador));
  return aBase64Url(new Uint8Array(resumen));
}

function leerOAuthGuardado(request: Request) {
  const valor = leerCookie(request, COOKIE_OAUTH);
  if (!valor) return null;
  const partes = valor.split(".");
  if (partes.length !== 2 || !partes[0] || !partes[1]) return null;
  return { state: partes[0], verificador: partes[1] };
}

export function crearHandler({ fetch }: Dependencias) {
  async function pedirTokens(env: Env, parametros: Record<string, string>) {
    const respuesta = await fetch(TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        ...parametros,
      }).toString(),
    });
    const cuerpo = (await respuesta.json().catch(() => ({}))) as Record<string, unknown>;
    return { ok: respuesta.ok, cuerpo };
  }

  return async (request: Request, env: Env): Promise<Response> => {
    const url = new URL(request.url);
    const origen = origenDe(request, env);
    const redirectUri = `${origen}${RUTAS_API.callback}`;

    if (url.pathname === RUTAS_API.login) {
      const state = bytesAleatorios(16);
      const verificador = bytesAleatorios(32);
      const desafio = await desafioPkce(verificador);
      const destino = new URL(AUTORIZAR);
      destino.search = new URLSearchParams({
        client_id: env.GOOGLE_CLIENT_ID,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: SCOPES,
        access_type: "offline",
        prompt: "consent",
        include_granted_scopes: "true",
        state,
        code_challenge: desafio,
        code_challenge_method: "S256",
      }).toString();
      return redirigir(destino.toString(), [
        cookie(COOKIE_OAUTH, `${state}.${verificador}`, DURACION_OAUTH),
      ]);
    }

    if (url.pathname === RUTAS_API.callback) {
      const volver = (marca: AvisoDrive | "conectado", cookies: string[] = []) =>
        redirigir(`${origen}/?${MARCA_DRIVE}=${marca}`, [borrarCookie(COOKIE_OAUTH), ...cookies]);
      const state = url.searchParams.get("state");
      const codigo = url.searchParams.get("code");
      const guardado = leerOAuthGuardado(request);
      if (!state || !guardado || state !== guardado.state) return volver("error");
      // El estudiante tocó "Cancelar" en la pantalla de Google.
      if (url.searchParams.get("error") === "access_denied") return volver("cancelado");
      if (!codigo) return volver("error");
      const { ok, cuerpo } = await pedirTokens(env, {
        grant_type: "authorization_code",
        code: codigo,
        code_verifier: guardado.verificador,
        redirect_uri: redirectUri,
      }).catch(() => ({ ok: false, cuerpo: {} as Record<string, unknown> }));
      const scopes = String(cuerpo.scope ?? "").split(" ");
      if (!ok || typeof cuerpo.refresh_token !== "string") return volver("error");
      if (!scopes.includes(SCOPE_DRIVE)) return volver("sin-permiso");
      try {
        const sesion = await cifrar(cuerpo.refresh_token, env);
        return volver("conectado", [cookie(COOKIE_SESION, sesion, DURACION_SESION)]);
      } catch {
        // Por ejemplo, una `SESSION_COOKIE_KEY` mal configurada: se vuelve igual a la app.
        return volver("error");
      }
    }

    if (url.pathname === RUTAS_API.token) {
      const valor = leerCookie(request, COOKIE_SESION);
      if (valor === null) return json({ estado: "no-conectado" }, 401);
      const cerrada = () => json({ estado: "sesion-cerrada" }, 401, [borrarCookie(COOKIE_SESION)]);
      const refresh = await descifrar(valor, env);
      if (refresh === null) return cerrada();
      try {
        const { ok, cuerpo } = await pedirTokens(env, {
          grant_type: "refresh_token",
          refresh_token: refresh,
        });
        if (!ok && cuerpo.error === "invalid_grant") return cerrada();
        if (!ok || typeof cuerpo.access_token !== "string") return json({ estado: "error" }, 502);
        let claims = claimsDe(cuerpo.id_token, env);
        if (!claims) {
          const info = await fetch(USERINFO, {
            headers: { Authorization: `Bearer ${cuerpo.access_token}` },
          });
          if (!info.ok) return json({ estado: "error" }, 502);
          claims = (await info.json()) as Record<string, unknown>;
        }
        const refreshActual =
          typeof cuerpo.refresh_token === "string" ? cuerpo.refresh_token : refresh;
        return json(
          {
            accessToken: cuerpo.access_token,
            expiresIn: Number(cuerpo.expires_in) || 3600,
            cuenta: cuentaDe(claims),
          },
          200,
          [cookie(COOKIE_SESION, await cifrar(refreshActual, env), DURACION_SESION)],
        );
      } catch {
        return json({ estado: "error" }, 502);
      }
    }

    if (url.pathname === RUTAS_API.logout) {
      if (request.method !== "POST") return responder(null, 405, { headers: { Allow: "POST" } });
      const valor = leerCookie(request, COOKIE_SESION);
      const refresh = valor === null ? null : await descifrar(valor, env);
      if (refresh !== null) {
        // Si Google no responde, igual se borra la cookie: el dispositivo queda desconectado.
        await fetch(REVOCAR, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({ token: refresh }).toString(),
        }).catch(() => undefined);
      }
      return responder(null, 204, { cookies: [borrarCookie(COOKIE_SESION)] });
    }

    return env.ASSETS.fetch(request);
  };
}
