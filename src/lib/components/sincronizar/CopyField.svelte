<script lang="ts">
  import Clipboard from "@withicons/svelte/kawaii/icons/clipboard";
  import ClipboardCheck from "@withicons/svelte/kawaii/icons/clipboard-check";
  import type { Copiable, SincronizacionManual } from "#lib/sincronizacion/manual.svelte.js";
  import { ICONO } from "#lib/ui/icons.js";
  import CopiedText from "../CopiedText.svelte";
  import { CLASE_CAMPO } from "./styles.js";

  let {
    sincronizacion,
    id,
    etiqueta,
  }: { sincronizacion: SincronizacionManual; id: Copiable; etiqueta: string } = $props();

  const texto = $derived(id === "enlace" ? sincronizacion.enlace : sincronizacion.codigo);
  const copiado = $derived(sincronizacion.portapapeles.actual === id);
</script>

<span class="mb-1.5 block text-sm text-texto-suave" id="sync-{id}-etiqueta">{etiqueta}</span>
<button
  type="button"
  aria-labelledby="sync-{id}-etiqueta"
  onclick={() => sincronizacion.copiar(id)}
  class="{CLASE_CAMPO} flex cursor-pointer items-center gap-2 text-left hover:bg-hover"
>
  <CopiedText {copiado} class="min-w-0 flex-1" claseCopiado="font-sans text-link-fuerte">
    <span class="block truncate">{texto}</span>
  </CopiedText>
  {#if copiado}
    <ClipboardCheck {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte" />
  {:else}
    <Clipboard {...ICONO.texto} aria-hidden="true" class="shrink-0" />
  {/if}
  <span class="sr-only" role="status">
    {copiado ? `${etiqueta} copiado al portapapeles` : `Copiar ${etiqueta.toLowerCase()}`}
  </span>
</button>
