<script lang="ts">
  import AlertTriangle from "@withicons/svelte/duo/icons/alert-triangle";
  import { ICONO } from "#lib/ui/icons.js";

  type Props = {
    /** La primera oración, en negrita y terminada en punto. */
    titulo: string;
    detalle?: string;
    /** `alert` para lo que el estudiante tiene que saber ya; `note` para un aviso fijo. */
    rol?: "alert" | "note";
    class?: string;
  };

  let { titulo, detalle, rol = "alert", class: clase = "mt-3" }: Props = $props();
</script>

<!-- Con el mismo estilo que el aviso "La sincronización es manual", pero con el ícono de advertencia. -->
<div role={rol} class="{clase} flex gap-2 text-sm text-texto-suave">
  <AlertTriangle {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 texto-aviso" />
  <p>
    <strong class="font-medium text-texto">{titulo}</strong>
    {#if detalle}{detalle}{/if}
  </p>
</div>
