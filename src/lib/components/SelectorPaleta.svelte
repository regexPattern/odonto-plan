<script lang="ts">
  import Monitor from "@withicons/svelte/kawaii/icons/monitor";
  import Moon from "@withicons/svelte/kawaii/icons/moon";
  import Palette from "@withicons/svelte/kawaii/icons/palette";
  import Sun from "@withicons/svelte/kawaii/icons/sun";
  import { setMode, userPrefersMode } from "mode-watcher";
  import { registrarPreferencias, track } from "#lib/analytics.js";
  import PanelPopover from "#lib/components/PanelPopover.svelte";
  import { PALETAS } from "#lib/palette/index.js";
  import paleta from "#lib/palette/state.svelte.js";
  import { ICONO } from "#lib/ui/iconos.js";

  const MODOS = [
    { id: "system", nombre: "Auto", Icono: Monitor, ajuste: "" },
    { id: "light", nombre: "Claro", Icono: Sun, ajuste: "" },
    { id: "dark", nombre: "Oscuro", Icono: Moon, ajuste: "ml-[3px] -mr-[3px]" },
  ] as const;

  const elegirModo = (id: (typeof MODOS)[number]["id"]) => {
    setMode(id);
    registrarPreferencias({ modo: id });
    track({ nombre: "modo_elegido", modo: id });
  };

  const opcion =
    "border border-borde bg-transparent px-3 py-2 text-texto hover:bg-hover aria-pressed:bg-seleccion";
</script>

<PanelPopover
  etiqueta="Paleta de colores"
  titulo="Apariencia"
  icono={Palette}
  animacion={{ nombre: "palette" }}
>
  <p id="tema-descripcion" class="mt-2 text-texto-tenue">
    Elegí el tema claro, oscuro o automático para seguir la configuración de tu dispositivo.
  </p>

  <section class="mt-3" aria-label="Tema" aria-describedby="tema-descripcion">
    <div class="grid grid-cols-3 gap-1.5 border border-borde p-1.5">
      {#each MODOS as { id, nombre, Icono, ajuste } (id)}
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 px-2.5 py-2 text-sm font-medium text-texto hover:bg-hover aria-pressed:bg-seleccion"
          aria-pressed={userPrefersMode.current === id}
          onclick={() => elegirModo(id)}
        >
          <Icono {...ICONO.texto} aria-hidden="true" class="shrink-0 text-link-fuerte {ajuste}" />
          {nombre}
        </button>
      {/each}
    </div>
  </section>

  <section class="mt-4" aria-labelledby="paleta-titulo">
    <h3 id="paleta-titulo" class="text-base font-medium">Paleta de colores</h3>
    <p id="paleta-descripcion" class="mt-1 text-texto-tenue">
      Elegí tus colores preferidos para distinguir las materias aprobadas, disponibles y bloqueadas.
    </p>
    <ul
      class="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-1.5"
      aria-describedby="paleta-descripcion"
    >
      {#each PALETAS as { id }, indice (id)}
        <li>
          <!-- `data-palette` hace que las muestras usen los colores de esta paleta. -->
          <button
            type="button"
            data-palette={id}
            class="{opcion} flex w-full items-center justify-center"
            aria-label={indice === 0 ? "Paleta predeterminada" : `Paleta ${indice + 1}`}
            aria-pressed={paleta.actual === id}
            onclick={() => paleta.elegir(id)}
          >
            <span class="flex shrink-0 gap-1" aria-hidden="true">
              <span class="size-5 border-2 border-border-aprobada bg-bg-aprobada"></span>
              <span class="size-5 border-2 border-border-desbloqueada bg-bg-desbloqueada"></span>
              <span class="size-5 border-2 border-dashed border-border-bloqueada bg-bg-bloqueada"
              ></span>
              <span class="size-5 border-2 border-link-border bg-link"></span>
            </span>
          </button>
        </li>
      {/each}
    </ul>
  </section>
</PanelPopover>
