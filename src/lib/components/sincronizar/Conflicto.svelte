<script lang="ts">
  import { Dialog } from "bits-ui";
  import { materiaDe } from "#lib/plan/index.js";
  import type { ConexionDrive } from "#lib/sincronizacion/drive.svelte.js";
  import type { Elecciones } from "#lib/sincronizacion/motor.js";
  import Aviso from "../Aviso.svelte";

  let { drive, cerrar }: { drive: ConexionDrive; cerrar: () => void } = $props();
  let pagina = $state(0);
  let elecciones = $state<Elecciones>({});
  let resuelto = $state(false);
  let aviso = $state<string | null>(null);
  let error = $state<string | null>(null);
  const conflictos = $derived(drive.estado.tipo === "conflicto" ? drive.estado.conflictos : []);
  const indice = $derived(Math.min(pagina, Math.max(0, conflictos.length - 1)));
  const actual = $derived(conflictos[indice]);
  const opciones = [
    { lado: "dispositivo", titulo: "Este dispositivo" },
    { lado: "drive", titulo: "Google Drive" },
  ] as const;

  $effect(() => {
    if (!resuelto && conflictos.length === 0) {
      cerrar();
    } else if (resuelto && conflictos.length > 0) {
      resuelto = false;
      pagina = 0;
      elecciones = {};
      error = null;
      aviso = "Google Drive cambió mientras tanto y hay un conflicto nuevo.";
    }
  });

  function resolver() {
    error = drive.resolverConflicto(elecciones);
    if (error === null) {
      resuelto = true;
      aviso = null;
      pagina = 0;
      elecciones = {};
    }
  }

  const boton =
    "cursor-pointer border border-borde-fuerte px-3 py-2 text-sm font-medium hover:bg-hover disabled:cursor-default disabled:opacity-50";
</script>

<Dialog.Root
  open={true}
  onOpenChange={(abierto) => {
    if (!abierto) cerrar();
  }}
>
  <Dialog.Portal>
    <Dialog.Overlay class="fixed inset-0 z-[60] bg-black/40" />
    <Dialog.Content
      class="fixed top-1/2 left-1/2 z-[61] max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-1/2 overflow-y-auto superficie-fuerte p-5 text-texto"
    >
      <Dialog.Title class="text-lg font-semibold">Conflicto de sincronización</Dialog.Title>
      {#if !resuelto && actual}
        <Dialog.Description class="mt-2 text-sm text-texto-suave"
          >Elegí qué conservar en todos tus dispositivos. Los cambios se aplican al tocar Listo.</Dialog.Description
        >
        {#if aviso}<Aviso tipo="advertencia" rol="status" texto={aviso} />{/if}
        <div aria-live="polite" class="mt-5">
          <p class="text-sm text-texto-suave">{indice + 1} de {conflictos.length}</p>
          <h3 class="mt-1 font-medium">{materiaDe(actual.codigo)?.nombre}</h3>
        </div>
        <div class="mt-3 grid grid-cols-2 gap-2">
          {#each opciones as { lado, titulo } (lado)}
            {@const calificacion = actual[lado]}
            <button
              type="button"
              class="{boton} flex flex-col gap-1 text-left aria-pressed:border-link-fuerte aria-pressed:bg-seleccion"
              aria-pressed={elecciones[actual.codigo] === lado}
              onclick={() => (elecciones[actual.codigo] = lado)}
            >
              {titulo}
              <span class="text-sm font-normal"
                >{calificacion === null ? "Sin aprobar" : "Calificación " + calificacion}</span
              >
            </button>
          {/each}
        </div>
        <div class="mt-5 flex flex-wrap justify-end gap-2">
          <Dialog.Close class="mr-auto cursor-pointer text-sm underline">Cerrar</Dialog.Close>
          <button
            type="button"
            class={boton}
            disabled={indice === 0}
            onclick={() => (pagina = indice - 1)}>Anterior</button
          >
          {#if indice + 1 < conflictos.length}
            <button
              type="button"
              class={boton}
              disabled={!elecciones[actual.codigo]}
              onclick={() => (pagina = indice + 1)}>Siguiente</button
            >
          {:else}
            <button
              type="button"
              class={boton}
              disabled={!elecciones[actual.codigo]}
              onclick={resolver}>Listo</button
            >
          {/if}
        </div>
      {:else if resuelto && conflictos.length === 0}
        <Dialog.Description class="mt-3 text-sm" role="status">
          {#if drive.puedeRevertir}
            Se aplicaron tus elecciones en este dispositivo. Si revertís, se recuperarán las
            opciones que descartaste.
          {:else}
            Se aplicaron tus elecciones en este dispositivo.
          {/if}
        </Dialog.Description>
        <div class="mt-5 flex justify-end gap-2">
          {#if drive.puedeRevertir}
            <button
              type="button"
              class={boton}
              onclick={() => {
                error = drive.revertirConflicto();
                if (error === null) cerrar();
              }}>Revertir</button
            >
          {/if}
          <Dialog.Close class={boton}>Cerrar</Dialog.Close>
        </div>
      {/if}
      {#if error}<Aviso tipo="error" rol="alert" texto={error} />{/if}
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
