<script lang="ts">
  import { useSvelteFlow, useViewportInitialized } from "@xyflow/svelte";
  import { tick } from "svelte";
  import { cargarVista, centrarAnioActual } from "./viewport.js";

  // `useSvelteFlow` solo funciona dentro de SvelteFlow.
  const flow = useSvelteFlow();
  const inicializada = useViewportInitialized();

  // `setViewport` y no CSS: también actualiza el controlador de gestos de xyflow.
  let restaurada = false;
  let anchoPrevio = 0;
  $effect(() => {
    if (restaurada || !inicializada.current) return;
    restaurada = true;
    anchoPrevio = window.innerWidth;
    tick()
      .then(() => flow.setViewport(cargarVista(), { duration: 0 }))
      .then(() => delete document.documentElement.dataset.vistaPendiente);
  });

  // En mobile la barra del navegador cambia el alto al hacer scroll.
  function alRedimensionar() {
    if (window.innerWidth === anchoPrevio) return;
    anchoPrevio = window.innerWidth;
    centrarAnioActual(flow, { duracionMs: 0 });
  }
</script>

<svelte:window onresize={alRedimensionar} />
