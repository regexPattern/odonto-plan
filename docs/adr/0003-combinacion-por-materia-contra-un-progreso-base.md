# La sincronización automática combina materia por materia contra un progreso base

Cuando el dispositivo y Google Drive cambiaron sin sincronizarse, hay que decidir qué progreso queda. Cada dispositivo guarda una copia del último progreso que sincronizó (la base) y compara los dos lados contra ella materia por materia: lo que cambió de un solo lado se aplica solo, y solo es conflicto de sincronización una materia que cambió de forma distinta en los dos. En la primera conexión la base es vacía, así que las materias que tiene un solo lado se suman. Lo elegimos porque el caso típico (aprobar una materia en el celular sin conexión y otra en la compu) no debería obligar al estudiante a elegir y perder una de las dos.

## Considered Options

- **Elegir un lado entero ("Este dispositivo" o "Google Drive"):** no necesita guardar una base, pero en el caso típico el estudiante pierde una materia y la tiene que volver a cargar.
- **Combinar sin base, sumando lo de los dos lados:** no distingue una materia que el otro lado nunca tuvo de una a la que se le quitó la aprobación, así que quitar una aprobación no se propagaría nunca.

## Consequences

- Cada dispositivo guarda la base junto al progreso. No conviene "simplificar" borrándola: sin ella, quitar la aprobación se confunde con una materia que falta.
- Si la base no existe (primera conexión, otra cuenta de Google o almacenamiento borrado), se combina contra una base vacía.
- En la primera conexión, una materia a la que se le quitó la aprobación en otro dispositivo puede volver si este todavía la tenía, por ejemplo de un Recibir viejo. Lo aceptamos: nunca se pierde progreso y el caso es raro, porque quien usa la sincronización automática deja de usar la manual.
