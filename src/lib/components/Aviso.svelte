<script lang="ts">
  import AlertCircle from "@withicons/svelte/line/icons/alert-circle";
  import AlertTriangle from "@withicons/svelte/line/icons/alert-triangle";
  import InfoCircle from "@withicons/svelte/line/icons/info-circle";
  import { COLOR_ADVERTENCIA, ICONO } from "#lib/ui/icons.js";

  const variantes = {
    informacion: { icono: InfoCircle, clase: "text-link-fuerte" },
    advertencia: { icono: AlertCircle, clase: COLOR_ADVERTENCIA },
    error: { icono: AlertTriangle, clase: "fill-red-400 text-red-950" },
  };

  type Props = {
    tipo: keyof typeof variantes;
    texto: string;
    rol: "alert" | "note" | "status";
    id?: string;
    class?: string;
  };

  let { tipo, texto, rol, id, class: clase = "mt-3" }: Props = $props();
  const { icono: Icono, clase: color } = $derived(variantes[tipo]);
  const fin = $derived(texto.indexOf(". "));
</script>

<div {id} role={rol} class="{clase} flex gap-2 text-sm text-texto-suave">
  <Icono {...ICONO.texto} aria-hidden="true" class="mt-0.5 shrink-0 {color}" />
  <p>
    <strong class="font-medium text-texto">{fin === -1 ? texto : texto.slice(0, fin + 1)}</strong>
    {#if fin !== -1}{texto.slice(fin + 2)}{/if}
  </p>
</div>
