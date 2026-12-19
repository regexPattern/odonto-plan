<script lang="ts">
  import "./layout.css";
  import { ModeWatcher, userPrefersMode } from "mode-watcher";
  import { onMount } from "svelte";
  import { iniciarAnalitica, registrarEvento, registrarPreferencias } from "#lib/analytics.js";
  import favicon from "#lib/assets/favicon.svg";
  import { SCRIPT_ARRANQUE } from "#lib/boot.js";
  import paleta from "#lib/theme/palette.svelte.js";

  let { children } = $props();

  onMount(() => {
    iniciarAnalitica();
    registrarPreferencias({ paleta: paleta.actual, modo: userPrefersMode.current });
    registrarEvento({ nombre: "$pageview" });
  });
</script>

<svelte:head>
  {@html `<script>${SCRIPT_ARRANQUE}</script>`}
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href={favicon} type="image/svg+xml" />
</svelte:head>

<ModeWatcher defaultMode="light" />

{@render children()}
