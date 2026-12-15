/**
 * Copia al portapapeles y recuerda cuál fue lo último copiado durante `duracion` ms, para
 * mostrar el "¡Copiado!" en el propio botón. Lanza si el navegador no permite copiar.
 */
export class Copiado<Id extends string = string> {
  actual = $state<Id | null>(null);
  #temporizador: ReturnType<typeof setTimeout> | undefined;
  #duracion: number;

  constructor(duracion = 2000) {
    this.#duracion = duracion;
  }

  async copiar(id: Id, texto: string) {
    await navigator.clipboard.writeText(texto);
    this.actual = id;
    clearTimeout(this.#temporizador);
    this.#temporizador = setTimeout(() => (this.actual = null), this.#duracion);
  }

  reiniciar() {
    clearTimeout(this.#temporizador);
    this.actual = null;
  }
}
