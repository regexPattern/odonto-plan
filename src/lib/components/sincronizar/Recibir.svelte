<script lang="ts">
  import AlertTriangle from "@withicons/svelte/duo/icons/alert-triangle";
  import Hash from "@withicons/svelte/kawaii/icons/hash";
  import History from "@withicons/svelte/kawaii/icons/history";
  import ThumbsUp from "@withicons/svelte/kawaii/icons/thumbs-up";
  import type { SincronizacionManual } from "#lib/sincronizacion/manual.svelte.js";
  import { ICONO } from "#lib/ui/icons.js";
  import { CLASE_CAMPO, CLASE_ENLACE } from "./styles.js";

  type Props = {
    sincronizacion: SincronizacionManual;
    sincronizacionAutomaticaActiva?: boolean;
  };

  let { sincronizacion, sincronizacionAutomaticaActiva = false }: Props = $props();

  const boton =
    "mt-4 flex w-full items-center justify-center gap-1.5 border px-3 py-2 text-sm font-medium";
  const botonAprobada = `${boton} border-border-aprobada bg-bg-aprobada text-fg-aprobada`;
</script>

<ol class="list-decimal space-y-1 pl-5 text-sm text-texto-suave">
  <li>
    En el otro dispositivo abrí
    <button type="button" class={CLASE_ENLACE} onclick={() => sincronizacion.irA("enviar")}
      >Enviar</button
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
    sincronizacion.previsualizar();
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
      bind:value={sincronizacion.entrada}
      oninput={(e) => {
        sincronizacion.previa = null;
        if (e instanceof InputEvent && e.inputType === "insertFromPaste") {
          sincronizacion.previsualizar();
        }
      }}
      spellcheck="false"
      autocomplete="off"
      class="{CLASE_CAMPO} pr-10"
    />
  </div>
</form>

{#if sincronizacionAutomaticaActiva}
  <div
    class="mt-4 flex gap-2 border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200"
    role="note"
  >
    <AlertTriangle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 texto-aviso" />
    <p>
      Tenés Google Drive conectado: el progreso recibido reemplaza el de todos tus dispositivos
      conectados.
    </p>
  </div>
{/if}

{#if sincronizacion.confirmacion}
  <div role="status" class="{botonAprobada} motion-safe:animate-qr-aparecer">
    {#if sincronizacion.confirmacion === "recibido"}
      <ThumbsUp {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      ¡Progreso recibido!
    {:else}
      <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      ¡Progreso revertido!
    {/if}
  </div>
{:else if sincronizacion.previa}
  <button
    type="button"
    class="{botonAprobada} cursor-pointer transition-[filter] hover:brightness-110"
    onclick={() => sincronizacion.recibir()}
  >
    <ThumbsUp {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    <span>
      Recibir progreso con
      <span class="tabular-nums">{sincronizacion.previa.length}</span>
      materias aprobadas
    </span>
  </button>
{:else if sincronizacion.anterior}
  <button
    type="button"
    class="{boton} cursor-pointer border-border-desbloqueada bg-bg-desbloqueada text-fg-desbloqueada transition-[filter] hover:brightness-110"
    onclick={() => sincronizacion.revertir()}
  >
    <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    Revertir a mi progreso anterior
  </button>
{/if}
{#if !sincronizacion.error}
  <p class="mt-3 text-sm texto-aviso">
    Luego de recibir el progreso podés revertir los cambios, pero solo mientras no hayas recargado
    ni cerrado la página.
  </p>
{/if}
