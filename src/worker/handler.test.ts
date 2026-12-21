import { describe, expect, it } from "vitest";
import { aBase64Url, crearHandler, desafioPkce, type Env } from "./handler.js";

const ORIGEN = "https://odonto-plan.test";

const env: Env = {
  ASSETS: { fetch: async () => new Response("asset") },
  GOOGLE_CLIENT_ID: "cliente-123",
  GOOGLE_CLIENT_SECRET: "secreto-456",
  SESSION_COOKIE_KEY: btoa(String.fromCharCode(...new Uint8Array(32).fill(7))),
};

const REFRESH_TOKEN = "refresh-de-carlos";

function idToken(claims: Record<string, unknown>) {
  const b64 = (o: object) => aBase64Url(new TextEncoder().encode(JSON.stringify(o)));
  return `${b64({ alg: "RS256" })}.${b64(claims)}.firma`;
}

class GoogleFalso {
  codigos = new Map([["codigo-valido", REFRESH_TOKEN]]);
  refreshValidos = new Set([REFRESH_TOKEN]);
  revocados: string[] = [];
  verificadoresRecibidos: string[] = [];
  desafioEsperado: string | null = null;
  incluirIdToken = true;
  perfilEnIdToken = true;
  userinfoCaido = false;
  caido = false;
  scopes = "openid email profile https://www.googleapis.com/auth/drive.appdata";
  cuenta = {
    sub: "google-sub-1",
    name: "Carlos Castillo",
    email: "carlos@example.com",
    picture: "https://lh3.googleusercontent.com/carlos",
  };

  fetch = async (url: string, init?: RequestInit) => {
    if (this.caido) return new Response("", { status: 503 });
    const form = new URLSearchParams(String(init?.body ?? ""));
    if (url === "https://oauth2.googleapis.com/token") {
      if (form.get("client_secret") !== env.GOOGLE_CLIENT_SECRET) {
        return this.error("invalid_client");
      }
      if (form.get("grant_type") === "authorization_code") {
        const verificador = form.get("code_verifier") ?? "";
        this.verificadoresRecibidos.push(verificador);
        if (!verificador) return this.error("invalid_grant");
        if (this.desafioEsperado && (await desafioPkce(verificador)) !== this.desafioEsperado) {
          return this.error("invalid_grant");
        }
      }
      const refresh =
        form.get("grant_type") === "authorization_code"
          ? this.codigos.get(form.get("code") ?? "")
          : form.get("refresh_token");
      if (!refresh || !this.refreshValidos.has(refresh)) return this.error("invalid_grant");
      return Response.json({
        access_token: `access-${this.revocados.length}-${Math.random()}`,
        expires_in: 3599,
        scope: this.scopes,
        token_type: "Bearer",
        ...(form.get("grant_type") === "authorization_code" ? { refresh_token: refresh } : {}),
        ...(this.incluirIdToken
          ? {
              id_token: idToken({
                aud: env.GOOGLE_CLIENT_ID,
                ...(this.perfilEnIdToken
                  ? this.cuenta
                  : { sub: this.cuenta.sub, email: this.cuenta.email }),
              }),
            }
          : {}),
      });
    }
    if (url === "https://oauth2.googleapis.com/revoke") {
      const token = form.get("token") ?? "";
      this.revocados.push(token);
      this.refreshValidos.delete(token);
      return new Response(null, { status: 200 });
    }
    if (url === "https://openidconnect.googleapis.com/v1/userinfo") {
      if (this.userinfoCaido) return new Response("", { status: 503 });
      return Response.json(this.cuenta);
    }
    return new Response("", { status: 404 });
  };

  private error(error: string) {
    return Response.json({ error }, { status: 400 });
  }
}

function crear(google = new GoogleFalso(), entorno: Env = env) {
  const handler = crearHandler({ fetch: google.fetch });
  return (ruta: string, init?: RequestInit) => handler(new Request(ORIGEN + ruta, init), entorno);
}

type Pedir = ReturnType<typeof crear>;

function cookies(respuesta: Response) {
  return new Map(
    respuesta.headers.getSetCookie().map((linea) => {
      const [par, ...atributos] = linea.split("; ");
      const i = par.indexOf("=");
      return [par.slice(0, i), { valor: par.slice(i + 1), atributos }] as const;
    }),
  );
}

async function conectar(pedir: Pedir, google?: GoogleFalso) {
  const login = await pedir("/api/login");
  const destino = new URL(login.headers.get("Location")!);
  const estado = destino.searchParams.get("state")!;
  if (google) google.desafioEsperado = destino.searchParams.get("code_challenge");
  const cookieEstado = cookies(login).get("drive_oauth")!.valor;
  const callback = await pedir(`/api/callback?code=codigo-valido&state=${estado}`, {
    headers: { Cookie: `drive_oauth=${cookieEstado}` },
  });
  return { login, callback, sesion: cookies(callback).get("drive_session")?.valor ?? "" };
}

describe("crearHandler", () => {
  it("login redirige a Google con los scopes, state, PKCE y access_type=offline", async () => {
    const pedir = crear();
    const respuesta = await pedir("/api/login");

    expect(respuesta.status).toBe(302);
    const destino = new URL(respuesta.headers.get("Location")!);
    expect(destino.origin + destino.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    const p = destino.searchParams;
    expect(p.get("client_id")).toBe("cliente-123");
    expect(p.get("redirect_uri")).toBe(`${ORIGEN}/api/callback`);
    expect(p.get("response_type")).toBe("code");
    expect(p.get("scope")?.split(" ").sort()).toEqual(
      ["email", "https://www.googleapis.com/auth/drive.appdata", "openid", "profile"].sort(),
    );
    expect(p.get("access_type")).toBe("offline");
    expect(p.get("prompt")).toBe("consent");
    expect(p.get("state")).toBeTruthy();
    expect(p.get("code_challenge")).toBeTruthy();
    expect(p.get("code_challenge_method")).toBe("S256");

    const cookieEstado = cookies(respuesta).get("drive_oauth")!;
    expect(cookieEstado.atributos).toEqual(
      expect.arrayContaining(["Path=/api", "HttpOnly", "Secure", "SameSite=Lax", "Max-Age=600"]),
    );
    const [estadoGuardado, verificador] = cookieEstado.valor.split(".");
    expect(estadoGuardado).toBe(p.get("state"));
    expect(await desafioPkce(verificador)).toBe(p.get("code_challenge"));
  });

  it("callback verifica state y PKCE, guarda la cookie cifrada y redirige con la marca", async () => {
    const google = new GoogleFalso();
    const { callback, sesion } = await conectar(crear(google), google);

    expect(callback.status).toBe(302);
    expect(callback.headers.get("Location")).toBe(`${ORIGEN}/?drive=conectado`);
    expect(google.verificadoresRecibidos).toHaveLength(1);
    const { atributos } = cookies(callback).get("drive_session")!;
    expect(atributos).toEqual(
      expect.arrayContaining([
        "Path=/api",
        "HttpOnly",
        "Secure",
        "SameSite=Lax",
        "Max-Age=34560000",
      ]),
    );
    expect(sesion).not.toContain(REFRESH_TOKEN);
    expect(atob(sesion.replace(/-/g, "+").replace(/_/g, "/"))).not.toContain(REFRESH_TOKEN);
    expect(cookies(callback).get("drive_oauth")?.atributos).toContain("Max-Age=0");
  });

  it.each([
    ["el estado no coincide (CSRF)", "?code=codigo-valido&state=otro", "abc.verificador", "error"],
    [
      "el estudiante canceló en Google",
      "?error=access_denied&state=abc",
      "abc.verificador",
      "cancelado",
    ],
    ["cancela con un state que no coincide", "?error=access_denied&state=otro", "abc.v", "error"],
    ["el código no es válido", "?code=codigo-falso&state=abc", "abc.verificador", "error"],
    ["falta el verificador PKCE en la cookie", "?code=codigo-valido&state=abc", "abc", "error"],
  ])("callback no guarda la sesión si %s", async (_, query, cookieEstado, marca) => {
    const respuesta = await crear()(`/api/callback${query}`, {
      headers: { Cookie: `drive_oauth=${cookieEstado}` },
    });
    expect(respuesta.headers.get("Location")).toBe(`${ORIGEN}/?drive=${marca}`);
    expect(cookies(respuesta).has("drive_session")).toBe(false);
    expect(cookies(respuesta).get("drive_oauth")?.atributos).toContain("Max-Age=0");
  });

  it("callback vuelve a la app con la marca de error si no puede cifrar la sesión", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google, { ...env, SESSION_COOKIE_KEY: "clave-invalida" });
    const { callback } = await conectar(pedir, google);

    expect(callback.status).toBe(302);
    expect(callback.headers.get("Location")).toBe(`${ORIGEN}/?drive=error`);
    expect(cookies(callback).has("drive_session")).toBe(false);
  });

  it("callback no guarda la sesión si el estudiante desmarcó el permiso de Drive", async () => {
    const google = new GoogleFalso();
    google.scopes = "openid email profile";
    const { callback } = await conectar(crear(google), google);

    expect(callback.headers.get("Location")).toBe(`${ORIGEN}/?drive=sin-permiso`);
    expect(cookies(callback).has("drive_session")).toBe(false);
  });

  it("token devuelve access token y cuenta del ID token, y renueva la cookie", async () => {
    const pedir = crear();
    const { sesion } = await conectar(pedir);

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("Cache-Control")).toBe("no-store");
    const cuerpo = await respuesta.json();
    expect(cuerpo).toEqual({
      accessToken: expect.stringMatching(/^access-/),
      expiresIn: 3599,
      cuenta: {
        id: "google-sub-1",
        nombre: "Carlos Castillo",
        email: "carlos@example.com",
        foto: "https://lh3.googleusercontent.com/carlos",
      },
    });
    const renovada = cookies(respuesta).get("drive_session")!;
    expect(renovada.atributos).toEqual(
      expect.arrayContaining([
        "Path=/api",
        "HttpOnly",
        "Secure",
        "SameSite=Lax",
        "Max-Age=34560000",
      ]),
    );
  });

  it("token pide la cuenta a userinfo si Google no manda el id_token", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.incluirIdToken = false;

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect((await respuesta.json()).cuenta).toEqual({
      id: "google-sub-1",
      nombre: "Carlos Castillo",
      email: "carlos@example.com",
      foto: "https://lh3.googleusercontent.com/carlos",
    });
  });

  it("token completa el nombre y la foto con userinfo si el id_token no los trae", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.perfilEnIdToken = false;

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect((await respuesta.json()).cuenta).toEqual({
      id: "google-sub-1",
      nombre: "Carlos Castillo",
      email: "carlos@example.com",
      foto: "https://lh3.googleusercontent.com/carlos",
    });
  });

  it("token usa la cuenta del id_token sin foto si userinfo falla", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.perfilEnIdToken = false;
    google.userinfoCaido = true;

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(200);
    expect((await respuesta.json()).cuenta).toEqual({
      id: "google-sub-1",
      nombre: "",
      email: "carlos@example.com",
      foto: null,
    });
  });

  it("token con un refresh token revocado borra la cookie y responde sesión cerrada", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.refreshValidos.clear();

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toEqual({ estado: "sesion-cerrada" });
    expect(cookies(respuesta).get("drive_session")?.atributos).toContain("Max-Age=0");
  });

  it.each([
    ["adulterada", (s: string) => s.slice(0, -2) + (s.endsWith("AA") ? "BB" : "AA")],
    ["ilegible", () => "no%20es%20base64!"],
    ["vacía", () => ""],
  ])("token con una cookie %s borra la cookie y responde sesión cerrada", async (_, alterar) => {
    const pedir = crear();
    const { sesion } = await conectar(pedir);

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${alterar(sesion)}` },
    });

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toEqual({ estado: "sesion-cerrada" });
    expect(cookies(respuesta).get("drive_session")?.atributos).toContain("Max-Age=0");
  });

  it("token sin cookie responde no conectado", async () => {
    const respuesta = await crear()("/api/token");

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toEqual({ estado: "no-conectado" });
  });

  it("token con Google caído responde un error pasajero y conserva la cookie", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.caido = true;

    const respuesta = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(502);
    expect(await respuesta.json()).toEqual({ estado: "error" });
    expect(cookies(respuesta).has("drive_session")).toBe(false);
  });

  it("logout revoca el refresh token en Google y borra la cookie", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);

    const respuesta = await pedir("/api/logout", {
      method: "POST",
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(204);
    expect(google.revocados).toEqual([REFRESH_TOKEN]);
    expect(cookies(respuesta).get("drive_session")?.atributos).toContain("Max-Age=0");
    const despues = await pedir("/api/token", {
      headers: { Cookie: `drive_session=${sesion}` },
    });
    expect(await despues.json()).toEqual({ estado: "sesion-cerrada" });
  });

  it("logout borra la cookie aunque Google no responda", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);
    google.caido = true;

    const respuesta = await pedir("/api/logout", {
      method: "POST",
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(204);
    expect(cookies(respuesta).get("drive_session")?.atributos).toContain("Max-Age=0");
  });

  it("logout solo acepta POST, para que un enlace no desconecte", async () => {
    const google = new GoogleFalso();
    const pedir = crear(google);
    const { sesion } = await conectar(pedir, google);

    const respuesta = await pedir("/api/logout", {
      headers: { Cookie: `drive_session=${sesion}` },
    });

    expect(respuesta.status).toBe(405);
    expect(google.revocados).toEqual([]);
  });

  it.each(["/", "/index.html", "/_app/immutable/app.js", "/api/otra-cosa"])(
    "%s sigue sirviendo los assets",
    async (ruta) => {
      const respuesta = await crear()(ruta);
      expect(await respuesta.text()).toBe("asset");
    },
  );
});
