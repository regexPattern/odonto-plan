# Odonto Plan

![Odonto Plan](https://assets.regexpattern.dev/odonto-plan/README.webp)

## Desarrollo local

```sh
pnpm install
pnpm dev     # la app en http://localhost:5173
pnpm test    # tests de Vitest
pnpm check   # svelte-check
```

### Sincronización automática (Google Drive)

Las rutas `/api/login`, `/api/callback`, `/api/token` y `/api/logout` las sirve el Worker de
Cloudflare de `src/worker/` (ver `docs/adr/0002-worker-para-la-sesion-de-google-drive.md`). Sin el
Worker la app funciona igual, pero la pestaña Google Drive no puede conectar.

Para probarla en local se corren el Worker y la app juntos. Vite manda `/api` al Worker
(`server.proxy` en `vite.config.ts`), así que el navegador ve un solo origen:

1. En Google Cloud, en el cliente OAuth "Aplicación web", agregá la URI de redirección
   `http://localhost:5173/api/callback`.
2. Agregá estas variables a `.env`, junto a `wrangler.jsonc`. Vite y Wrangler usan ese
   archivo en local. Está en `.gitignore`. Si ya usabas `.dev.vars`, mové sus variables
   a `.env` y retiralo para que Wrangler lea el archivo compartido.

   ```sh
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   SESSION_COOKIE_KEY=...      # openssl rand -base64 32
   APP_ORIGIN=http://localhost:5173
   ```

   `APP_ORIGIN` es obligatorio en local: `wrangler dev` reescribe el host de la request al dominio de
   producción, y sin él la URI de redirección no coincidiría.

3. Generá el build una vez (Wrangler exige que exista `./build`) y levantá los dos procesos:

   ```sh
   pnpm build
   pnpm wrangler dev     # el Worker en http://localhost:8787
   pnpm dev              # en otra terminal
   ```

4. Abrí `http://localhost:5173`. La cookie de sesión es `Secure`: Chrome y Firefox la aceptan en
   `http://localhost`, pero Safari no, así que en Safari hay que probar contra producción o un
   túnel con HTTPS.

### Producción

Los secretos del Worker se cargan una vez con:

```sh
pnpm wrangler secret put GOOGLE_CLIENT_ID
pnpm wrangler secret put GOOGLE_CLIENT_SECRET
pnpm wrangler secret put SESSION_COOKIE_KEY   # openssl rand -base64 32
```

En producción `APP_ORIGIN` no hace falta: se toma de la request. El cliente OAuth necesita la URI
`https://odonto-plan.carlosecp.com/api/callback`, la API de Google Drive activada y la pantalla de
consentimiento publicada "En producción" (en "Testing" los refresh tokens vencen a los 7 días).
