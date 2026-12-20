import { describe, expect, it } from "vitest";
import { crearFuenteDeTokens, type Cuenta } from "./sesion.js";

const CARLOS: Cuenta = {
  id: "google-sub-1",
  nombre: "Carlos Castillo",
  email: "carlos@example.com",
  foto: "https://lh3.googleusercontent.com/carlos",
};

/** El Worker falso: responde `/api/token` y `/api/logout` según su estado y cuenta las llamadas. */
class WorkerFalso {
  estado: "conectado" | "no-conectado" | "sesion-cerrada" | "caido" | "sin-red" = "conectado";
  emitidos = 0;
  logouts = 0;

  fetch = async (url: string, init?: RequestInit) => {
    if (this.estado === "sin-red") throw new TypeError("Failed to fetch");
    if (url === "/api/logout" && init?.method === "POST") {
      this.logouts++;
      this.estado = "no-conectado";
      return new Response(null, { status: 204 });
    }
    if (url !== "/api/token") return new Response("", { status: 404 });
    if (this.estado === "caido") return Response.json({ estado: "error" }, { status: 502 });
    if (this.estado !== "conectado") return Response.json({ estado: this.estado }, { status: 401 });
    this.emitidos++;
    return Response.json({
      accessToken: `token-${this.emitidos}`,
      expiresIn: 3600,
      cuenta: CARLOS,
    });
  };
}

function crear(worker = new WorkerFalso()) {
  let ahora = 0;
  const fuente = crearFuenteDeTokens({ fetch: worker.fetch, ahora: () => ahora });
  return { fuente, worker, avanzar: (ms: number) => (ahora += ms) };
}

describe("crearFuenteDeTokens", () => {
  it("con la sesión abierta devuelve el access token y la cuenta conectada", async () => {
    const { fuente } = crear();
    expect(await fuente.obtener()).toEqual({
      estado: "conectado",
      accessToken: "token-1",
      cuenta: CARLOS,
    });
  });

  it("reusa el token en memoria mientras no vence, y pide otro cuando vence", async () => {
    const { fuente, worker, avanzar } = crear();
    await fuente.obtener();
    avanzar(30 * 60_000);
    expect(await fuente.obtener()).toMatchObject({ accessToken: "token-1" });
    avanzar(30 * 60_000);
    expect(await fuente.obtener()).toMatchObject({ accessToken: "token-2" });
    expect(worker.emitidos).toBe(2);
  });

  it("varios pedidos simultáneos comparten una sola llamada al Worker", async () => {
    const { fuente, worker } = crear();
    await Promise.all([fuente.obtener(), fuente.obtener(), fuente.obtener()]);
    expect(worker.emitidos).toBe(1);
  });

  it("renovar pide un token nuevo aunque el anterior no haya vencido (Google Drive respondió 401)", async () => {
    const { fuente } = crear();
    await fuente.obtener();
    expect(await fuente.renovar()).toMatchObject({ accessToken: "token-2" });
  });

  it("distingue la sesión cerrada por Google de un error de red", async () => {
    const { fuente, worker } = crear();

    worker.estado = "sin-red";
    expect(await fuente.obtener()).toEqual({ estado: "error-pasajero" });
    worker.estado = "caido";
    expect(await fuente.obtener()).toEqual({ estado: "error-pasajero" });
    worker.estado = "sesion-cerrada";
    expect(await fuente.obtener()).toEqual({ estado: "sesion-cerrada" });
    worker.estado = "no-conectado";
    expect(await fuente.obtener()).toEqual({ estado: "no-conectado" });
  });

  it("si la sesión se cierra, olvida el token que tenía en memoria", async () => {
    const { fuente, worker } = crear();
    await fuente.obtener();
    worker.estado = "sesion-cerrada";
    expect(await fuente.renovar()).toEqual({ estado: "sesion-cerrada" });
    expect(await fuente.obtener()).toEqual({ estado: "sesion-cerrada" });
  });

  it("desconectar avisa al Worker y olvida el token", async () => {
    const { fuente, worker } = crear();
    await fuente.obtener();

    expect(await fuente.desconectar()).toBe(true);

    expect(worker.logouts).toBe(1);
    expect(await fuente.obtener()).toEqual({ estado: "no-conectado" });
  });

  it("desconectar sin red informa que no pudo y conserva la sesión", async () => {
    const { fuente, worker } = crear();
    await fuente.obtener();
    worker.estado = "sin-red";

    expect(await fuente.desconectar()).toBe(false);

    worker.estado = "conectado";
    expect(await fuente.obtener()).toMatchObject({ estado: "conectado", accessToken: "token-1" });
  });
});
