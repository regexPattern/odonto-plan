# Las electivas se modelan como un año más en el plan

En el dominio, las electivas no son un año (ver `GLOSSARY.md`). Aun así, `plan.json` las guarda como el último elemento de `anios`, y el código las reconoce con `esAnioElectivas`. Lo decidimos así porque así comparten la estructura de los años: el grafo las dibuja como una columna más, y los recorridos del plan las incluyen sin una lista aparte. Las pocas diferencias se resuelven en el lugar donde importan, con `esAnioElectivas`. Separarlas complicaría ese código a cambio de una pureza de modelo que no aporta nada en la práctica.

## Consequences

- No conviene "arreglarlo" sacando las electivas de `anios` para alinearlo con el glosario. El código de sincronización codifica cada materia según su posición en `MATERIAS`, que sale de recorrer `anios` en orden. Cualquier cambio de forma tiene que mantener exactamente ese orden, o los códigos de sincronización ya generados dejan de funcionar.
- Lo que en el dominio depende de los años (como el año actual) tiene que excluir explícitamente el grupo de electivas.
