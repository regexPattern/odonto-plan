<script lang="ts">
  import { DESCRIPCION, IMAGEN_OG, NOMBRE_SITIO, TITULO, URL_SITIO } from "#lib/sitio.js";

  // Datos estructurados WebSite: Google los usa para el nombre del sitio en los resultados.
  const WEBSITE_JSON_LD = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: NOMBRE_SITIO,
    alternateName: ["Odonto Plan", "OdontoPlan UBA"],
    url: URL_SITIO,
    inLanguage: "es-AR",
  });
</script>

<svelte:head>
  <title>{TITULO}</title>
  <link rel="canonical" href={URL_SITIO} />
  <meta name="description" content={DESCRIPCION} />
  <meta name="author" content={NOMBRE_SITIO} />
  <meta name="application-name" content={NOMBRE_SITIO} />
  <meta name="robots" content="index, follow" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="es_AR" />
  <meta property="og:site_name" content={NOMBRE_SITIO} />
  <meta property="og:title" content={TITULO} />
  <meta property="og:url" content={URL_SITIO} />
  <meta property="og:description" content={DESCRIPCION} />
  <meta property="og:image" content={IMAGEN_OG} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={NOMBRE_SITIO} />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={TITULO} />
  <meta name="twitter:description" content={DESCRIPCION} />
  <meta name="twitter:image" content={IMAGEN_OG} />
  <meta name="twitter:image:alt" content={NOMBRE_SITIO} />
  {@html `<script type="application/ld+json">${WEBSITE_JSON_LD}</script>`}
</svelte:head>
