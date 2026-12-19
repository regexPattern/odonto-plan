import { crearHandler, type Env } from "./handler.js";

const handler = crearHandler({ fetch: (url, init) => fetch(url, init) });

// Solo las rutas `/api/*` llegan acá (`run_worker_first` en wrangler.jsonc); el resto lo sirven
// los assets estáticos directamente.
export default {
  fetch: (request: Request, env: Env) => handler(request, env),
};
