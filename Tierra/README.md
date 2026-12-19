# Tierra

Sistema de agentes que acompaña la inspección de una vivienda terminada y la postventa que sigue. Una persona recorre la unidad con su celular; el agente la guía en vivo, mide, registra cada problema con su evidencia y su ubicación en la planta, arma el expediente, estima el costo de reparación y coordina a quienes tienen que reparar hasta comprobar en terreno que quedó resuelto.

Equipo **VibeSolvers** · Hack CChC 2026.

## Estado

Proceso y arquitectura definidos. El único código es el scraper de costos.

- [Flujo del proceso](docs/flujo-proceso.md): vista general, cinco diagramas de detalle, decisiones tomadas, quién decide cada cosa y trazabilidad.
- [Arquitectura](docs/arquitectura.md): componentes, visores, la inspección en vivo, agentes y arnés, trazabilidad, canales, alcance de la primera versión y la crítica independiente con lo que se hizo con cada hallazgo.
- [Lo que falta de parte del equipo](FALTA.md): accesos, datos y decisiones pendientes.
- [Visor interactivo](visor/index.html): página que lee ese mismo documento y permite recorrer el flujo paso a paso. Para verla en local, sirve la carpeta `Tierra/` y abre `/visor/`.
- [Scraper de costos](scraper/README.md): precios de reparación del MINVU y montos de juicios publicados, depurados y con una web local para consultarlos.
