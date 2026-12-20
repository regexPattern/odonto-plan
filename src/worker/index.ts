import { crearHandler, type Env } from "./handler.js";

const handler = crearHandler({ fetch: (url, init) => fetch(url, init) });

export default {
  fetch: (request: Request, env: Env) => handler(request, env),
};
