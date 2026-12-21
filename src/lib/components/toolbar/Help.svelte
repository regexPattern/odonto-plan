<script lang="ts">
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import HelpCircle from "@withicons/svelte/kawaii/icons/help-circle";
  import MousePointerClick from "@withicons/svelte/kawaii/icons/mouse-pointer-click";
  import Percent from "@withicons/svelte/kawaii/icons/percent";
  import { onMount } from "svelte";
  import { registrarEvento } from "#lib/analytics.js";
  import { CLAVES, guardar, leer } from "#lib/storage.js";
  import { ICONO } from "#lib/ui/icons.js";
  import ui from "#lib/ui/state.svelte.js";
  import PanelPopover from "./PanelPopover.svelte";

  type Opcion = {
    id: string;
    icono: typeof HelpCircle;
    texto: string;
    mostrar: () => void;
  };

  const opciones: Opcion[] = [
    {
      id: "materia",
      icono: MousePointerClick,
      texto:
        "Hacé clic en una materia para ver sus detalles. Hacé clic en el año para centrarlo en la pantalla.",
      mostrar: () => ui.resaltarMaterias(),
    },
    {
      id: "progreso",
      icono: Percent,
      texto:
        "Poné el mouse o el dedo sobre la barra de progreso para ver cuántas materias aprobaste.",
      mostrar: () => ui.mostrarDetalleProgreso(),
    },
    {
      id: "sincronizar",
      icono: CloudUpload,
      texto: "El botón de sincronización te permite pasar tu progreso a otro dispositivo.",
      mostrar: () => (ui.sincronizarAbierto = true),
    },
  ];

  function elegir(opcion: Opcion) {
    registrarEvento({ nombre: "ayuda-opcion-clic", opcion: opcion.id });
    ui.ayudaAbierta = false;
    opcion.mostrar();
  }

  onMount(() => {
    if (leer(CLAVES.ayudaVista) === null && guardar(CLAVES.ayudaVista, "1")) {
      ui.ayudaAbierta = true;
    }
  });
</script>

<PanelPopover
  etiqueta="Ayuda"
  titulo="Ayuda"
  iconoBoton={HelpCircle}
  animacion={{ nombre: "help-circle" }}
  bind:open={ui.ayudaAbierta}
  onOpenChange={(abierta) => ui.alCambiarAyuda(abierta)}
  align="end"
  class="w-72 p-3 text-sm"
>
  <ul class="mt-3 flex flex-col gap-1">
    {#each opciones as opcion (opcion.id)}
      {@const Icono = opcion.icono}
      <li>
        <button
          type="button"
          onclick={() => elegir(opcion)}
          class="flex w-full cursor-pointer items-start gap-2 p-1.5 text-left text-sm hover:bg-hover focus-visible:-outline-offset-2"
        >
          <Icono {...ICONO.texto} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{opcion.texto}</span>
        </button>
      </li>
    {/each}
  </ul>
</PanelPopover>
