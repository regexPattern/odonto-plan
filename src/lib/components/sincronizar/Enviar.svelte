<script lang="ts">
  import DienteSolido from "@withicons/svelte/solid/icons/tooth";
  import type { SincronizacionManual } from "#lib/sincronizacion/manual.svelte.js";
  import { ICONO } from "#lib/ui/icons.js";
  import CopyField from "./CopyField.svelte";
  import { CLASE_ENLACE } from "./styles.js";

  let { sincronizacion }: { sincronizacion: SincronizacionManual } = $props();

  const DIENTES_POR_LADO = 8;
  const PERIODO_ONDA_S = 1.4;
  const dientes = Array.from({ length: DIENTES_POR_LADO ** 2 }, (_, i) => ({
    retraso: ((i % DIENTES_POR_LADO) + Math.floor(i / DIENTES_POR_LADO)) * 0.1 - PERIODO_ONDA_S,
  }));

  async function generarQR(texto: string) {
    const { default: QRCode } = await import("qrcode");
    return QRCode.toDataURL(texto, { errorCorrectionLevel: "M", margin: 2, width: 256 });
  }
</script>

<ol class="list-decimal space-y-1 pl-5 text-sm text-texto-suave">
  <li>En el otro dispositivo, escaneá el QR con la cámara o abrí el enlace en el navegador.</li>
  <li>
    También podés copiar el código y, en el otro dispositivo, abrir
    <button type="button" class={CLASE_ENLACE} onclick={() => sincronizacion.irA("recibir")}
      >Recibir</button
    > y pegarlo ahí.
  </li>
  <li>
    En el otro dispositivo, revisá la cantidad de materias aprobadas y confirmá para recibir el
    progreso.
  </li>
</ol>
<div class="mx-auto my-4 size-48">
  {#await generarQR(sincronizacion.enlace)}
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
          style="animation-delay: {retraso}s"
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
<CopyField {sincronizacion} id="enlace" etiqueta="Enlace" />
<div class="mt-4"><CopyField {sincronizacion} id="codigo" etiqueta="Código" /></div>
