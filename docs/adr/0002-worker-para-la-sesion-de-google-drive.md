# Un Worker sin estado mantiene la sesión de Google Drive

La sincronización automática guarda el progreso en la carpeta de datos de la app en Google Drive (`drive.appdata`). El sitio es estático, y la opción obvia era autorizar solo desde el navegador con Google Identity Services. La descartamos porque en ese modelo Google no entrega refresh token, el access token dura alrededor de una hora y cada token nuevo exige un gesto del usuario. En una visita posterior la página no podría bajar el progreso al abrir: la sincronización dejaría de ser automática.

Por eso agregamos al Worker de Cloudflare que ya sirve el sitio unas pocas rutas que hacen el flujo con código de autorización. El refresh token se guarda cifrado en una cookie httpOnly del propio estudiante, y el Worker lo canjea por access tokens cuando el navegador se los pide. El navegador habla directo con la API de Drive. El Worker no tiene base de datos ni guarda nada del estudiante del lado del servidor.

## Considered Options

- **Solo cliente (token model de GIS):** no necesita backend, pero cada visita requiere un toque para sincronizar. Lo descartamos porque no cumple con lo que el glosario define como sincronización automática.
- **Worker con base de datos de sesiones:** permitiría revocar sesiones del lado del servidor, pero hay que guardar tokens de terceros. La cookie cifrada da lo mismo sin guardar nada.
- **Worker con almacenamiento propio (D1 o KV):** Google solo para identificar al estudiante y el progreso en una base de datos nuestra. Es más simple y tiene escrituras transaccionales, sin ventana de carrera. Lo descartamos porque tendríamos las calificaciones de todos los estudiantes y la responsabilidad de cuidarlas. Con Drive, el progreso queda en la cuenta del propio estudiante y el Worker nunca lo ve.

## Consequences

- El sitio deja de ser 100 % estático: el despliegue incluye código del Worker y dos secretos: el client secret de Google y la clave de cifrado de la cookie. El client ID no es secreto, pero se carga junto con ellos para tener la configuración de Google en un solo lugar.
- La app de Google Cloud tiene que estar publicada "En producción". En modo "Testing", los refresh tokens vencen a los 7 días. `drive.appdata` es un scope no sensible, así que no hace falta la verificación de Google.
- La API de Drive no admite escrituras condicionales (`If-Match`). Los conflictos se detectan en el cliente comparando el campo `version` del archivo; queda una ventana de carrera chica que aceptamos.
