<script lang="ts">
  import CloudUpload from "@withicons/svelte/kawaii/icons/cloud-upload";
  import HelpCircle from "@withicons/svelte/kawaii/icons/help-circle";
  import MousePointerClick from "@withicons/svelte/kawaii/icons/mouse-pointer-click";
  import Percent from "@withicons/svelte/kawaii/icons/percent";
  import { onMount } from "svelte";
  import { track } from "#lib/analytics.js";
  import PanelPopover from "#lib/components/PanelPopover.svelte";
  import graph from "#lib/graph/state.svelte.js";
  import { CLAVES, guardarPersistido, leerPersistido } from "#lib/storage.js";
  import {
    emitirAyuda,
    escucharClicEnCanvas,
    EVENTOS_AYUDA,
    type EventoAyuda,
  } from "#lib/ui/eventos.js";
  import { ICONO } from "#lib/ui/iconos.js";

  let abierto = $state(false);

  // Ayuda y ficha de materia se excluyen: abrir una cierra la otra.
  $effect(() => {
    if (graph.materiaSeleccionada) abierto = false;
  });

  const alCambiar = (open: boolean) => {
    if (open) graph.deseleccionarMateria();
  };

  type Opcion = {
    id: string;
    icono: typeof HelpCircle;
    texto: string;
    /** Elementos que laten al elegir la opción. */
    selector?: string;
    /** Evento que abre o muestra lo que explica la opción. */
    evento?: EventoAyuda;
  };

  const opciones: Opcion[] = [
    {
      id: "materia",
      icono: MousePointerClick,
      selector: ".svelte-flow__node-materia",
      texto:
        "Hacé clic en una materia para ver sus detalles. Hacé clic en el año para centrarlo en la pantalla.",
    },
    {
      id: "progreso",
      icono: Percent,
      evento: EVENTOS_AYUDA.progreso,
      texto:
        "Poné el mouse o el dedo sobre la barra de progreso para ver cuántas materias aprobaste.",
    },
    {
      id: "sincronizar",
      icono: CloudUpload,
      evento: EVENTOS_AYUDA.sincronizar,
      texto: "El botón de sincronización te permite pasar tu progreso a otro dispositivo.",
    },
  ];

  // Cierra la ayuda y hace latir el elemento al que se refiere la opción (o dispara su evento).
  const resaltar = ({ selector, evento }: Opcion) => {
    abierto = false;
    // Solo una animación a la vez: corta cualquier otra en curso.
    for (const el of document.querySelectorAll(".ayuda-destacada")) {
      el.classList.remove("ayuda-destacada");
    }
    if (evento) emitirAyuda(evento);
    if (!selector) return;
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      void el.offsetWidth; // reinicia la animación
      el.classList.add("ayuda-destacada");
      el.addEventListener("animationend", () => el.classList.remove("ayuda-destacada"), {
        once: true,
      });
    }
  };

  // Con varios menús abiertos, un clic en el canvas cierra la ayuda también (no solo el último).
  $effect(() => {
    if (abierto) return escucharClicEnCanvas(() => (abierto = false));
  });

  // Primera visita: el popup se abre solo.
  onMount(() => {
    try {
      if (leerPersistido(CLAVES.ayudaVista) !== null) return;
      guardarPersistido(CLAVES.ayudaVista, "1");
      abierto = true;
    } catch {
      // Sin acceso a localStorage: queda solo el botón, para no abrirla en cada visita.
    }
  });
</script>

<PanelPopover
  etiqueta="Ayuda"
  titulo="Ayuda"
  icono={HelpCircle}
  animacion={{ nombre: "help-circle" }}
  bind:open={abierto}
  onOpenChange={alCambiar}
  align="end"
  class="w-72 p-3 text-sm"
>
  <ul class="mt-3 flex flex-col gap-1">
    {#each opciones as opcion (opcion.id)}
      {@const Icono = opcion.icono}
      <li>
        <button
          type="button"
          onclick={() => {
            track({ nombre: "ayuda_opcion_clic", opcion: opcion.id });
            resaltar(opcion);
          }}
          class="flex w-full cursor-pointer items-start gap-2 p-1.5 text-left text-sm hover:bg-hover focus-visible:-outline-offset-2"
        >
          <Icono {...ICONO.texto} class="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{opcion.texto}</span>
        </button>
      </li>
    {/each}
  </ul>
</PanelPopover>

<style>
  /* 2 pulsos de 1.5s = 3s en total. En modo claro el color se oscurece para que destaque. */
  :global(.ayuda-destacada) {
    --halo: color-mix(in oklab, var(--color-link-outline) 70%, black);
    animation: ayuda-halo 1.5s ease-out 2;
  }

  :global(.dark .ayuda-destacada) {
    --halo: var(--color-link-outline);
  }

  @keyframes ayuda-halo {
    0% {
      box-shadow: 0 0 0 0 color-mix(in oklab, var(--halo) 75%, transparent);
    }
    100% {
      box-shadow: 0 0 0 14px transparent;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    :global(.ayuda-destacada) {
      animation: none;
    }
  }
</style>
