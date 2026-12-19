/** `copiar` lanza si el navegador no permite escribir en el portapapeles. */
export class Portapapeles<Id extends string = string> {
  actual = $state<Id | null>(null);
  #temporizador: ReturnType<typeof setTimeout> | undefined;
  #duracionMs: number;

  constructor(duracionMs = 2000) {
    this.#duracionMs = duracionMs;
  }

  async copiar(id: Id, texto: string) {
    await navigator.clipboard.writeText(texto);
    this.actual = id;
    clearTimeout(this.#temporizador);
    this.#temporizador = setTimeout(() => (this.actual = null), this.#duracionMs);
  }

  reiniciar() {
    clearTimeout(this.#temporizador);
    this.actual = null;
  }
}
