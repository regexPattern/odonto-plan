<script lang="ts">
  import { page } from "$app/state";
  import { DESCRIPCION, NOMBRE_SITIO, RUTA_IMAGEN_OG, TITULO } from "#lib/site.js";

  // En el prerender `page.url` tiene el origen de `paths.origin` (vite.config.ts).
  const url = $derived(new URL("/", page.url.origin).href);
  const imagen = $derived(new URL(RUTA_IMAGEN_OG, page.url.origin).href);

  // Datos estructurados WebSite: Google los usa para el nombre del sitio en los resultados.
  const jsonLd = $derived(
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: NOMBRE_SITIO,
      alternateName: ["Odonto Plan", "OdontoPlan UBA"],
      url,
      inLanguage: "es-AR",
    }),
  );
</script>

<svelte:head>
  <title>{TITULO}</title>
  <link rel="canonical" href={url} />
  <meta name="description" content={DESCRIPCION} />
  <meta name="author" content={NOMBRE_SITIO} />
  <meta name="application-name" content={NOMBRE_SITIO} />
  <meta name="robots" content="index, follow" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="es_AR" />
  <meta property="og:site_name" content={NOMBRE_SITIO} />
  <meta property="og:title" content={TITULO} />
  <meta property="og:url" content={url} />
  <meta property="og:description" content={DESCRIPCION} />
  <meta property="og:image" content={imagen} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={NOMBRE_SITIO} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={TITULO} />
  <meta name="twitter:description" content={DESCRIPCION} />
  <meta name="twitter:image" content={imagen} />
  <meta name="twitter:image:alt" content={NOMBRE_SITIO} />
  {@html `<script type="application/ld+json">${jsonLd}</script>`}
</svelte:head>
