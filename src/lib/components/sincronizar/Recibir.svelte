<script lang="ts">
  import CheckCircle from "@withicons/svelte/kawaii/icons/check-circle";
  import Download from "@withicons/svelte/kawaii/icons/download";
  import Hash from "@withicons/svelte/kawaii/icons/hash";
  import History from "@withicons/svelte/kawaii/icons/history";
  import type { SincronizacionManual } from "#lib/sincronizacion/manual.svelte.js";
  import { ICONO } from "#lib/ui/icons.js";
  import Aviso from "../Aviso.svelte";
  import { CLASE_BOTON_PRINCIPAL, CLASE_CAMPO, CLASE_ENLACE } from "./styles.js";

  type Props = {
    sincronizacion: SincronizacionManual;
    sincronizacionAutomaticaActiva?: boolean;
  };

  let { sincronizacion, sincronizacionAutomaticaActiva = false }: Props = $props();

  const boton =
    "mt-4 flex w-full items-center justify-center gap-1.5 border px-3 py-2 text-sm font-medium";
  const botonPrincipal = `${boton} ${CLASE_BOTON_PRINCIPAL}`;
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
  <Aviso
    tipo="advertencia"
    rol="note"
    class="mt-4"
    texto="Tenés Google Drive conectado. El progreso recibido reemplaza el de todos tus dispositivos conectados."
  />
{/if}

{#if !sincronizacion.error}
  <Aviso
    tipo="advertencia"
    rol="note"
    texto="Podés revertir los cambios. Si recargás o cerrás la página, perdés esa opción."
  />
{/if}

{#if sincronizacion.confirmacion}
  <div role="status" class="{botonPrincipal} motion-safe:animate-qr-aparecer">
    {#if sincronizacion.confirmacion === "recibido"}
      <CheckCircle {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      ¡Progreso recibido!
    {:else}
      <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
      ¡Progreso revertido!
    {/if}
  </div>
{:else if sincronizacion.previa}
  <button
    type="button"
    class="{botonPrincipal} cursor-pointer"
    onclick={() => sincronizacion.recibir()}
  >
    <Download {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    <span>
      Recibir progreso con
      <span class="tabular-nums">{sincronizacion.previa.length}</span>
      materias aprobadas
    </span>
  </button>
{:else if sincronizacion.anterior}
  <button
    type="button"
    class="{boton} cursor-pointer border-borde-fuerte hover:bg-hover"
    onclick={() => sincronizacion.revertir()}
  >
    <History {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    Revertir a mi progreso anterior
  </button>
{/if}
