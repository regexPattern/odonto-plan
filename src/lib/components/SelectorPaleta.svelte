<script lang="ts">
  import X from "@withicons/svelte/kawaii/icons/close";
  import Monitor from "@withicons/svelte/kawaii/icons/monitor";
  import Moon from "@withicons/svelte/kawaii/icons/moon";
  import Palette from "@withicons/svelte/kawaii/icons/palette";
  import Sun from "@withicons/svelte/kawaii/icons/sun";
  import { Popover } from "bits-ui";
  import { setMode, userPrefersMode } from "mode-watcher";
  import { registrarPreferencias, track } from "#lib/analytics.js";
  import { animar } from "#lib/ui/animar.js";
  import { PALETAS } from "#lib/palette/index.js";
  import paleta from "#lib/palette/state.svelte.js";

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

<Popover.Root>
  <Popover.Trigger
    class="boton-herramienta wm-trigger"
    aria-label="Paleta de colores"
    title="Paleta de colores"
  >
    <span class="flex shrink-0" use:animar={{ nombre: "palette" }}><Palette size={24} /></span>
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content
      side="bottom"
      align="center"
      sideOffset={8}
      collisionPadding={8}
      aria-labelledby="apariencia-titulo"
      class="relative z-50 w-72 max-w-[calc(100vw-1rem)] origin-(--bits-popover-content-transform-origin) superficie-fuerte p-3 text-sm text-texto motion-safe:data-[state=closed]:animate-salida-panel motion-safe:data-[state=open]:animate-entrada-panel"
    >
      <Popover.Close
        aria-label="Cerrar"
        class="absolute top-2 right-2 flex size-7 items-center justify-center text-texto hover:bg-hover"
      >
        <X size={18} aria-hidden="true" />
      </Popover.Close>
      <h2 id="apariencia-titulo" class="flex items-center gap-2 text-base font-medium sm:text-xl">
        <Palette size={24} aria-hidden="true" class="shrink-0 text-link-fuerte" />
        Apariencia
      </h2>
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
              <Icono size={16} aria-hidden="true" class="shrink-0 text-link-fuerte {ajuste}" />
              {nombre}
            </button>
          {/each}
        </div>
      </section>

      <section class="mt-4" aria-labelledby="paleta-titulo">
        <h3 id="paleta-titulo" class="text-base font-medium">Paleta de colores</h3>
        <p id="paleta-descripcion" class="mt-1 text-texto-tenue">
          Elegí tus colores preferidos para distinguir las materias aprobadas, disponibles y
          bloqueadas.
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
                  <span class="size-5 border-2 border-border-desbloqueada bg-bg-desbloqueada"
                  ></span>
                  <span
                    class="size-5 border-2 border-dashed border-border-bloqueada bg-bg-bloqueada"
                  ></span>
                  <span class="size-5 border-2 border-link-border bg-link"></span>
                </span>
              </button>
            </li>
          {/each}
        </ul>
      </section>
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
