<script lang="ts">
  import Check from "@withicons/svelte/kawaii/icons/check";
  import ChevronLeft from "@withicons/svelte/kawaii/icons/chevron-left";
  import ChevronRight from "@withicons/svelte/kawaii/icons/chevron-right";
  import MonitorSmartphone from "@withicons/svelte/kawaii/icons/monitor-smartphone";
  import { materiaDe } from "#lib/plan/index.js";
  import type { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import type { Elecciones } from "#lib/sincronizacion/motor.js";
  import { ICONO } from "#lib/ui/icons.js";
  import Aviso from "../Aviso.svelte";
  import GoogleDriveLogo from "./GoogleDriveLogo.svelte";
  import { CLASE_BOTON_PRINCIPAL } from "./styles.js";

  type Props = { drive: ConexionDrive; claseBoton: string };

  let { drive, claseBoton }: Props = $props();
  const uid = $props.id();
  let pagina = $state(0);
  let elecciones = $state<Elecciones>({});
  let error = $state<string | null>(null);
  const conflictos = $derived(drive.estado.tipo === "conflicto" ? drive.estado.conflictos : []);
  const indice = $derived(Math.min(pagina, Math.max(0, conflictos.length - 1)));
  const actual = $derived(conflictos[indice]);
  const completo = $derived(conflictos.every(({ codigo }) => elecciones[codigo]));
  const opciones = [
    { lado: "dispositivo", titulo: "Este dispositivo" },
    { lado: "drive", titulo: "Google Drive" },
  ] as const;

  function resolver() {
    error = drive.resolverConflicto(elecciones);
    if (error === null) {
      pagina = 0;
      elecciones = {};
    }
  }

  const OPCION =
    "flex cursor-pointer flex-col items-start gap-0.5 px-3 py-2 text-left text-sm hover:bg-hover aria-pressed:bg-seleccion";
  const FLECHA =
    "flex size-8 cursor-pointer items-center justify-center hover:bg-hover disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent";
</script>

{#if actual}
  {@const id = `${uid}-materia`}
  {@const varias = conflictos.length > 1}
  <div class="mt-4 grid grid-cols-[2rem_1fr_2rem] items-center gap-2">
    {#if varias}
      <button
        type="button"
        class={FLECHA}
        aria-label="Materia anterior"
        disabled={indice === 0}
        onclick={() => (pagina = indice - 1)}
      >
        <ChevronLeft {...ICONO.titulo} aria-hidden="true" />
      </button>
    {/if}
    <div aria-live="polite" class="col-start-2 text-center">
      <p {id} class="text-sm font-medium text-balance">{materiaDe(actual.codigo)?.nombre}</p>
      {#if varias}
        <p class="text-xs text-texto-suave tabular-nums">{indice + 1} de {conflictos.length}</p>
      {/if}
    </div>
    {#if varias}
      <button
        type="button"
        class={FLECHA}
        aria-label="Materia siguiente"
        disabled={indice + 1 >= conflictos.length}
        onclick={() => (pagina = indice + 1)}
      >
        <ChevronRight {...ICONO.titulo} aria-hidden="true" />
      </button>
    {/if}
  </div>
  <div
    role="group"
    aria-labelledby={id}
    class="mt-2 grid grid-cols-2 gap-1.5 border border-borde p-1.5"
  >
    {#each opciones as { lado, titulo } (lado)}
      {@const calificacion = actual[lado]}
      <button
        type="button"
        class={OPCION}
        aria-pressed={elecciones[actual.codigo] === lado}
        onclick={() => (elecciones[actual.codigo] = lado)}
      >
        <span class="flex items-center gap-1.5 text-texto-suave">
          {#if lado === "drive"}
            <GoogleDriveLogo />
          {:else}
            <MonitorSmartphone
              {...ICONO.texto}
              aria-hidden="true"
              class="shrink-0 text-link-fuerte"
            />
          {/if}
          {titulo}
        </span>
        <span class="font-medium"
          >{calificacion === null ? "Sin aprobar" : `Calificación ${calificacion}`}</span
        >
      </button>
    {/each}
  </div>
  <button
    type="button"
    class="{claseBoton} {completo ? CLASE_BOTON_PRINCIPAL : 'border-borde-fuerte'}"
    disabled={!completo}
    onclick={resolver}
  >
    <Check {...ICONO.texto} aria-hidden="true" class="shrink-0" />
    {conflictos.length === 1 ? "Resolver conflicto" : "Resolver conflictos"}
  </button>
  {#if error}<Aviso tipo="error" rol="alert" texto={error} />{/if}
{/if}
