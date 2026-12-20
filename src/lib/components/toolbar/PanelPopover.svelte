<script lang="ts">
  import type { WithIconComponent } from "@withicons/svelte";
  import X from "@withicons/svelte/kawaii/icons/close";
  import { Popover } from "bits-ui";
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { animar } from "#lib/ui/attachments/animar.js";
  import { ICONO } from "#lib/ui/icons.js";

  type Props = {
    etiqueta: string;
    titulo: string;
    icono: WithIconComponent;
    animacion: { nombre: string; preset?: string };
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    align?: "start" | "center" | "end";
    class?: string;
    adjunto?: Attachment<HTMLElement>;
    /** Se dibuja sobre la esquina superior derecha del botón. */
    indicador?: Snippet;
    children: Snippet;
  };

  let {
    etiqueta,
    titulo,
    icono: Icono,
    animacion,
    open = $bindable(false),
    onOpenChange,
    align = "center",
    class: clase = "w-72 max-w-[calc(100vw-1rem)] p-3 text-sm",
    adjunto,
    indicador,
    children,
  }: Props = $props();

  const idTitulo = $props.id();
</script>

<Popover.Root bind:open {onOpenChange}>
  <Popover.Trigger
    class="boton-herramienta wm-trigger relative"
    aria-label={etiqueta}
    title={etiqueta}
  >
    <span class="flex shrink-0" {@attach animar(animacion.nombre, animacion.preset)}
      ><Icono {...ICONO.control} /></span
    >
    {@render indicador?.()}
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content
      side="bottom"
      {align}
      sideOffset={8}
      collisionPadding={8}
      aria-labelledby={idTitulo}
      {@attach adjunto}
      class="relative z-50 origin-(--bits-popover-content-transform-origin) superficie-fuerte text-texto motion-safe:data-[state=closed]:animate-salida-panel motion-safe:data-[state=open]:animate-entrada-panel {clase}"
    >
      <Popover.Close
        aria-label="Cerrar"
        class="absolute top-2 right-2 flex size-7 items-center justify-center text-texto hover:bg-hover"
      >
        <X {...ICONO.titulo} aria-hidden="true" />
      </Popover.Close>
      <h2 id={idTitulo} class="flex items-center gap-2 text-base font-medium sm:text-xl">
        <Icono {...ICONO.titulo} aria-hidden="true" class="shrink-0 text-link-fuerte" />
        {titulo}
      </h2>
      {@render children()}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
