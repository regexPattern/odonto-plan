import type { RequestHandler } from "./$types";

export const prerender = true;

export const GET: RequestHandler = ({ url }) => {
  const texto = `User-agent: *
Disallow:

Sitemap: ${new URL("/sitemap.xml", url).href}
`;
  return new Response(texto, { headers: { "Content-Type": "text/plain" } });
};
