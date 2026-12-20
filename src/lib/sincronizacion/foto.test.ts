import { describe, expect, it } from "vitest";
import { crearFotoDeCuenta, descargarFoto, type FotoGuardada } from "./foto.js";

const URL_FOTO = "https://lh3.googleusercontent.com/carlos";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
const DATOS = "data:image/png;base64,iVBORw==";

class GoogleFalso {
  pedidos: string[] = [];
  sinRed = false;
  respuesta = () => new Response(PNG, { status: 200, headers: { "Content-Type": "image/png" } });

  fetch = async (url: string) => {
    this.pedidos.push(url);
    if (this.sinRed) throw new TypeError("Failed to fetch");
    return this.respuesta();
  };
}

function crear(inicial: unknown = null) {
  const google = new GoogleFalso();
  let guardado: unknown = inicial;
  let cambios = 0;
  const foto = crearFotoDeCuenta({
    fetch: google.fetch,
    almacenamiento: {
      leer: () => guardado,
      guardar: (valor: FotoGuardada) => (guardado = valor),
      borrar: () => (guardado = null),
    },
    alCambiar: () => cambios++,
  });
  return { foto, google, guardado: () => guardado, cambios: () => cambios };
}

describe("descargarFoto", () => {
  it("convierte la imagen en un data URL", async () => {
    const google = new GoogleFalso();
    expect(await descargarFoto(URL_FOTO, google)).toBe(DATOS);
  });

  it("devuelve null si Google no responde con una imagen", async () => {
    const google = new GoogleFalso();
    google.respuesta = () => new Response("<html>", { headers: { "Content-Type": "text/html" } });
    expect(await descargarFoto(URL_FOTO, google)).toBeNull();
    google.respuesta = () =>
      new Response(PNG, { status: 404, headers: { "Content-Type": "image/png" } });
    expect(await descargarFoto(URL_FOTO, google)).toBeNull();
  });

  it("devuelve null si la imagen es demasiado grande para guardarla", async () => {
    const google = new GoogleFalso();
    google.respuesta = () =>
      new Response(new Uint8Array(300_000), { headers: { "Content-Type": "image/jpeg" } });
    expect(await descargarFoto(URL_FOTO, google)).toBeNull();
  });

  it("devuelve null sin conexión", async () => {
    const google = new GoogleFalso();
    google.sinRed = true;
    expect(await descargarFoto(URL_FOTO, google)).toBeNull();
  });
});

describe("crearFotoDeCuenta", () => {
  it("muestra la URL de Google hasta que la foto queda guardada", async () => {
    const { foto, guardado, cambios } = crear();
    expect(foto.mostrar(URL_FOTO)).toBe(URL_FOTO);
    await foto.actualizar(URL_FOTO);
    expect(foto.mostrar(URL_FOTO)).toBe(DATOS);
    expect(guardado()).toEqual({ url: URL_FOTO, datos: DATOS });
    expect(cambios()).toBe(1);
  });

  it("usa la foto guardada sin volver a descargarla", async () => {
    const { foto, google } = crear({ url: URL_FOTO, datos: DATOS });
    expect(foto.mostrar(URL_FOTO)).toBe(DATOS);
    await foto.actualizar(URL_FOTO);
    expect(google.pedidos).toEqual([]);
  });

  it("descarga la foto nueva si la cuenta cambió de foto", async () => {
    const otra = "https://lh3.googleusercontent.com/carlos-nueva";
    const { foto, google } = crear({ url: URL_FOTO, datos: DATOS });
    expect(foto.mostrar(otra)).toBe(otra);
    await foto.actualizar(otra);
    expect(google.pedidos).toEqual([otra]);
    expect(foto.mostrar(otra)).toBe(DATOS);
  });

  it("no pide la misma foto dos veces a la vez", async () => {
    const { foto, google } = crear();
    await Promise.all([foto.actualizar(URL_FOTO), foto.actualizar(URL_FOTO)]);
    expect(google.pedidos).toEqual([URL_FOTO]);
  });

  it("no guarda nada si la descarga falla y lo reintenta después", async () => {
    const { foto, google, guardado } = crear();
    google.sinRed = true;
    await foto.actualizar(URL_FOTO);
    expect(guardado()).toBeNull();
    expect(foto.mostrar(URL_FOTO)).toBe(URL_FOTO);
    google.sinRed = false;
    await foto.actualizar(URL_FOTO);
    expect(foto.mostrar(URL_FOTO)).toBe(DATOS);
  });

  it("no muestra nada si la cuenta no tiene foto", () => {
    const { foto } = crear({ url: URL_FOTO, datos: DATOS });
    expect(foto.mostrar(null)).toBeNull();
  });

  it("ignora lo guardado si no es una imagen", () => {
    const { foto } = crear({ url: URL_FOTO, datos: "javascript:alert(1)" });
    expect(foto.mostrar(URL_FOTO)).toBe(URL_FOTO);
  });

  it("olvidar borra la foto guardada y descarta la descarga en curso", async () => {
    const { foto, guardado } = crear({ url: URL_FOTO, datos: DATOS });
    foto.olvidar();
    expect(guardado()).toBeNull();
    expect(foto.mostrar(URL_FOTO)).toBe(URL_FOTO);

    const pendiente = foto.actualizar(URL_FOTO);
    foto.olvidar();
    await pendiente;
    expect(guardado()).toBeNull();
  });
});
