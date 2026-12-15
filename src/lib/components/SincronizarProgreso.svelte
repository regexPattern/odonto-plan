<script lang="ts">
  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";
  import AlertTriangle from "@withicons/svelte/kawaii/icons/alert-triangle";
  import Clipboard from "@withicons/svelte/kawaii/icons/clipboard";
  import ClipboardCheck from "@withicons/svelte/kawaii/icons/clipboard-check";
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import FileDown from "@withicons/svelte/kawaii/icons/file-down";
  import FileUp from "@withicons/svelte/kawaii/icons/file-up";
  import Hash from "@withicons/svelte/kawaii/icons/hash";
  import History from "@withicons/svelte/kawaii/icons/history";
  import ThumbsUp from "@withicons/svelte/kawaii/icons/thumbs-up";
  import DienteSolido from "@withicons/svelte/solid/icons/tooth";
  import { Tabs } from "bits-ui";
  import { onMount } from "svelte";
  import { track } from "#lib/analytics.js";
  import PanelPopover from "#lib/components/PanelPopover.svelte";
  import TextoCopiado from "#lib/components/TextoCopiado.svelte";
  import graph from "#lib/graph/state.svelte.js";
  import type { MateriaAprobada } from "#lib/plan/calificacion.js";
  import { guardarMateriasAprobadas } from "#lib/plan/storage.js";
  import { codificar, crearEnlace, decodificar, PREFIJO_FRAGMENTO } from "#lib/sync/codigo.js";
  import { Copiado } from "#lib/ui/copiado.svelte.js";
  import { escucharAyuda, EVENTOS_AYUDA } from "#lib/ui/eventos.js";
  import { ICONO } from "#lib/ui/iconos.js";
  import { seguirTeclado } from "#lib/ui/seguir-teclado.js";
  import { tabulable } from "#lib/ui/tabulable.js";

  const DIENTES_POR_LADO = 8;
  const dientes = Array.from({ length: DIENTES_POR_LADO ** 2 }, (_, i) => ({
    // Onda diagonal: el retraso crece con fila + columna. Se resta el período (1.4s) para que
    // la onda arranque ya en marcha y no haya un primer pulso aislado en la esquina.
    retraso: ((i % DIENTES_POR_LADO) + Math.floor(i / DIENTES_POR_LADO)) * 0.1,
  }));

  const campo =
    "w-full border border-borde-fuerte bg-campo px-3 py-2.5 font-mono text-sm pointer-coarse:text-base";

  let abierto = $state(false);
  let entrada = $state("");
  let previa = $state<MateriaAprobada[] | null>(null);
  let anterior = $state<MateriaAprobada[] | null>(null);
  let error = $state("");
  let confirmacion = $state<"" | "recibido" | "revertido">("");
  let seccion = $state("enviar");
  let alto = $state<number>();
  const portapapeles = new Copiado<"enlace" | "codigo">();
  let temporizadorAviso: ReturnType<typeof setTimeout>;

  const codigo = $derived(codificar(graph.materiasAprobadas));
  const enlace = $derived(crearEnlace(codigo, window.location));

  const generarQR = async (texto: string) => {
    // Solo en `vite dev`: permite ver el skeleton. Se elimina del build de producción.
    if (import.meta.env.DEV) await new Promise((r) => setTimeout(r, 3000));
    const { default: QRCode } = await import("qrcode");
    return QRCode.toDataURL(texto, { errorCorrectionLevel: "M", margin: 2, width: 256 });
  };

  function abrir() {
    abierto = true;
  }

  function alCambiarAbierto(valor: boolean) {
    if (valor) {
      graph.deseleccionarMateriaEnMobile();
      return;
    }
    previa = null;
    portapapeles.reiniciar();
    error = confirmacion = "";
  }

  function previsualizar(origen: "pegado" | "enlace" = "pegado") {
    error = confirmacion = "";
    previa = null;
    try {
      previa = decodificar(entrada);
      track({ nombre: "sync_previsualizado", origen, materias: previa.length });
    } catch (e) {
      error = (e as Error).message;
      track({ nombre: "sync_error", etapa: "previsualizar", mensaje: error });
    }
  }

  // Guardar antes de aplicar: si el almacenamiento falla, el grafo queda intacto.
  function aplicar(materias: MateriaAprobada[]) {
    try {
      guardarMateriasAprobadas(materias);
    } catch {
      error = "No se pudo guardar en este dispositivo. No se aplicaron cambios.";
      track({ nombre: "sync_error", etapa: "guardar", mensaje: error });
      return false;
    }
    graph.materiasAprobadas = materias;
    error = "";
    return true;
  }

  // Feedback transitorio en el propio botón; al terminar vuelve a mostrar "Revertir" (si aplica).
  function confirmar(tipo: "recibido" | "revertido") {
    confirmacion = tipo;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => {
      confirmacion = "";
      if (tipo === "recibido") {
        abierto = false;
        alCambiarAbierto(false);
      }
    }, 2000);
  }

  function recibir() {
    const actual = graph.materiasAprobadas;
    if (previa && aplicar(previa)) {
      anterior = actual;
      track({ nombre: "sync_aplicado", materias: previa.length });
      confirmar("recibido");
      previa = null;
      entrada = "";
    }
  }

  function deshacer() {
    if (anterior && aplicar(anterior)) {
      anterior = null;
      track({ nombre: "sync_revertido" });
      confirmar("revertido");
    }
  }

  async function copiar(id: "enlace" | "codigo", texto: string) {
    try {
      await portapapeles.copiar(id, texto);
      error = "";
      track({ nombre: "sync_copiado", tipo: id });
    } catch {
      error = "No se pudo copiar automáticamente. Seleccioná el texto y copialo manualmente.";
      track({ nombre: "sync_error", etapa: "copiar", mensaje: error });
    }
  }

  onMount(() => {
    // Un enlace compartido solo abre la previsualización: nunca se recibe sin confirmar.
    const leerFragmento = () => {
      const hash = window.location.hash;
      if (!hash.startsWith(PREFIJO_FRAGMENTO)) return;
      replaceState(window.location.pathname + window.location.search, page.state);
      entrada = hash;
      seccion = "recibir";
      abrir();
      previsualizar("enlace");
    };
    leerFragmento();
    window.addEventListener("hashchange", leerFragmento);
    // Desde la ayuda: abre este menú.
    const dejarDeEscucharAyuda = escucharAyuda(EVENTOS_AYUDA.sincronizar, abrir);
    return () => {
      window.removeEventListener("hashchange", leerFragmento);
      dejarDeEscucharAyuda();
    };
  });
</script>

{#snippet campoCopiable(id: "enlace" | "codigo", etiqueta: string, texto: string)}
  {@const copiado = portapapeles.actual === id}
  <span class="mb-1.5 block text-sm text-texto-suave" id="sync-{id}-etiqueta">{etiqueta}</span>
  <button
    type="button"
    aria-labelledby="sync-{id}-etiqueta"
    onclick={() => copiar(id, texto)}
    class="{campo} flex cursor-pointer items-center gap-2 text-left hover:bg-hover"
  >
    <TextoCopiado {copiado} class="min-w-0 flex-1" claseCopiado="font-sans text-link-fuerte">
      <span class="block truncate">{texto}</span>
    </TextoCopiado>
    {#if copiado}
      <ClipboardCheck {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
    {:else}
      <Clipboard {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    {/if}
    <span class="sr-only" role="status">
      {copiado ? `${etiqueta} copiado al portapapeles` : `Copiar ${etiqueta.toLowerCase()}`}
    </span>
  </button>
{/snippet}

<PanelPopover
  etiqueta="Sincronizar progreso"
  titulo="Sincronizar progreso"
  icono={CloudUpload}
  animacion={{ nombre: "cloud-upload", preset: "rise" }}
  bind:open={abierto}
  onOpenChange={alCambiarAbierto}
  adjunto={seguirTeclado}
  class="max-h-(--bits-popover-content-available-height) w-[calc(100vw-1rem)] max-w-md [scrollbar-width:none] overflow-y-auto overscroll-contain p-4 text-base [&::-webkit-scrollbar]:hidden"
>
  <div
    class="mt-3 flex gap-2 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
    role="note"
  >
    <AlertTriangle
      {...ICONO.texto}
      aria-hidden="true"
      class="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
    />
    <p>
      <strong class="font-medium">La sincronización es manual.</strong> Los cambios posteriores no se
      actualizan solos, sino que tenés que irlos cargando a medida los vas registrando al final de cada
      cuatrimestre.
    </p>
  </div>

  <Tabs.Root
    bind:value={seccion}
    activationMode="manual"
    onValueChange={() => (error = confirmacion = "")}
    class="mt-4"
  >
    <Tabs.List class="grid grid-cols-2 gap-1.5 border border-borde p-1.5">
      <Tabs.Trigger
        {@attach tabulable}
        value="enviar"
        class="flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium hover:bg-hover data-[state=active]:bg-seleccion"
      >
        <FileUp {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
        Enviar
      </Tabs.Trigger>
      <Tabs.Trigger
        {@attach tabulable}
        value="recibir"
        class="flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium hover:bg-hover data-[state=active]:bg-seleccion"
      >
        <FileDown {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
        Recibir
      </Tabs.Trigger>
    </Tabs.List>
    <div
      class="-m-1 overflow-hidden p-1 transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style:height={alto === undefined ? undefined : `${alto + 8}px`}
    >
      <div bind:clientHeight={alto}>
        <Tabs.Content value="enviar" class="pt-4 outline-none">
          <ol class="list-decimal space-y-1 pl-5 text-sm text-texto-suave">
            <li>
              En el otro dispositivo, escaneá el QR con la cámara o abrí el enlace en el navegador.
            </li>
            <li>
              También podés copiar el código y, en el otro dispositivo, abrir
              <button
                type="button"
                class="cursor-pointer text-link-fuerte underline underline-offset-2 hover:no-underline"
                onclick={() => {
                  seccion = "recibir";
                  error = confirmacion = "";
                }}>Recibir</button
              > y pegarlo ahí.
            </li>
            <li>
              En el otro dispositivo, revisá la cantidad de materias aprobadas y confirmá para
              recibir el progreso.
            </li>
          </ol>
          <div class="mx-auto my-4 size-48">
            {#await generarQR(enlace)}
              <div
                class="grid size-full grid-cols-8 place-items-center overflow-hidden border border-borde bg-campo p-1"
                role="status"
                aria-label="Generando código QR"
              >
                {#each dientes as { retraso }}
                  <DienteSolido
                    {...ICONO.texto}
                    aria-hidden="true"
                    class="text-pista motion-safe:animate-qr-onda"
                    style="animation-delay: {retraso - 1.4}s"
                  />
                {/each}
              </div>
            {:then src}
              <img
                {src}
                alt="QR para recibir tu progreso en otro dispositivo"
                class="size-full bg-white motion-safe:animate-qr-aparecer"
              />
            {/await}
          </div>
          {@render campoCopiable("enlace", "Enlace", enlace)}
          <div class="mt-4">{@render campoCopiable("codigo", "Código", codigo)}</div>
        </Tabs.Content>
        <Tabs.Content value="recibir" class="pt-4 outline-none">
          <ol class="list-decimal space-y-1 pl-5 text-sm text-texto-suave">
            <li>
              En el otro dispositivo abrí
              <button
                type="button"
                class="cursor-pointer text-link-fuerte underline underline-offset-2 hover:no-underline"
                onclick={() => {
                  seccion = "enviar";
                  error = confirmacion = "";
                }}>Enviar</button
              >.
            </li>
            <li>Escaneá el QR, o copiá el enlace o el código.</li>
            <li>Pegalo acá abajo y vas a ver cuántas materias aprobadas vas a recibir.</li>
            <li>Si la cantidad es correcta, tocá "Recibir progreso".</li>
          </ol>
          <form
            class="mt-4 space-y-1.5"
            onsubmit={(e) => {
              e.preventDefault();
              previsualizar();
            }}
          >
            <label class="block text-sm" for="sync-entrada">Pegá un enlace o código</label>
            <div class="relative">
              <Hash
                {...ICONO.texto}
                aria-hidden="true"
                class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
              />
              <input
                id="sync-entrada"
                bind:value={entrada}
                oninput={(e) => {
                  previa = null;
                  // Al pegar, previsualiza solo; al tipear espera a Enter.
                  if (e instanceof InputEvent && e.inputType === "insertFromPaste") previsualizar();
                }}
                spellcheck="false"
                autocomplete="off"
                class="{campo} pr-10"
              />
            </div>
          </form>

          {#if previa || anterior || confirmacion}
            {#if confirmacion}
              <div
                role="status"
                class="mt-4 flex w-full items-center justify-center gap-1.5 border border-border-aprobada bg-bg-aprobada px-3 py-2 text-sm font-medium text-fg-aprobada motion-safe:animate-qr-aparecer"
              >
                {#if confirmacion === "recibido"}
                  <ThumbsUp {...ICONO.texto} aria-hidden="true" class="shrink-0" />
                  ¡Progreso recibido!
                {:else}
                  <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
                  ¡Progreso revertido!
                {/if}
              </div>
            {:else if previa}
              <button
                type="button"
                class="mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 border border-border-aprobada bg-bg-aprobada px-3 py-2 text-sm font-medium text-fg-aprobada transition-[filter] hover:brightness-110"
                onclick={recibir}
              >
                <ThumbsUp {...ICONO.texto} aria-hidden="true" class="shrink-0" />
                <span>
                  Recibir progreso con
                  <span class="tabular-nums">{previa.length}</span>
                  materias aprobadas
                </span>
              </button>
            {:else}
              <button
                type="button"
                class="mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 border border-border-desbloqueada bg-bg-desbloqueada px-3 py-2 text-sm font-medium text-fg-desbloqueada transition-[filter] hover:brightness-110"
                onclick={deshacer}
              >
                <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
                Revertir a mi progreso anterior
              </button>
            {/if}
          {/if}
          {#if !error}
            <p class="mt-3 text-sm text-amber-600 dark:text-amber-400">
              Luego de recibir el progreso podés revertir los cambios, pero solo mientras no hayas
              recargado ni cerrado la página.
            </p>
          {/if}
        </Tabs.Content>
      </div>
    </div>
  </Tabs.Root>

  {#if error}
    <p role="alert" class="mt-3 text-sm text-amber-600 dark:text-amber-400">
      {error}
    </p>
  {/if}
</PanelPopover>
