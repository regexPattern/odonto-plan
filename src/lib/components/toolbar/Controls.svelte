<script lang="ts">
  import RotateCcw from "@withicons/svelte/kawaii/icons/rotate-ccw";
  import ZoomIn from "@withicons/svelte/kawaii/icons/zoom-in";
  import ZoomOut from "@withicons/svelte/kawaii/icons/zoom-out";
  import { useSvelteFlow, useViewport } from "@xyflow/svelte";
  import { MAX_ZOOM, MIN_ZOOM } from "#lib/graph/layout.js";
  import { centrarAnioActual } from "#lib/graph/viewport.js";
  import { ICONO } from "#lib/ui/icons.js";

  const flow = useSvelteFlow();
  const DURACION_ZOOM = { duration: 200 };

  const viewport = useViewport();
  const EPSILON = 1e-3;
  const puedeAcercar = $derived(viewport.current.zoom < MAX_ZOOM - EPSILON);
  const puedeAlejar = $derived(viewport.current.zoom > MIN_ZOOM + EPSILON);
</script>

<div class="flex items-center gap-1.5 sm:gap-2" role="group" aria-label="Controles de vista">
  <button
    type="button"
    class="boton-herramienta disabled:cursor-not-allowed disabled:opacity-40 max-sm:hidden!"
    aria-label="Acercar"
    title="Acercar"
    disabled={!puedeAcercar}
    onclick={() => flow.zoomIn(DURACION_ZOOM)}
  >
    <ZoomIn {...ICONO.control} />
  </button>
  <button
    type="button"
    class="boton-herramienta disabled:cursor-not-allowed disabled:opacity-40 max-sm:hidden!"
    aria-label="Alejar"
    title="Alejar"
    disabled={!puedeAlejar}
    onclick={() => flow.zoomOut(DURACION_ZOOM)}
  >
    <ZoomOut {...ICONO.control} />
  </button>
  <button
    type="button"
    class="boton-herramienta"
    aria-label="Restablecer vista"
    title="Restablecer vista"
    onclick={() => centrarAnioActual(flow)}
  >
    <RotateCcw {...ICONO.control} />
  </button>
</div>
