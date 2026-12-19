/**
 * Arma src/datos/costos.json con los precios públicos que reúne scraper/ (tablas DS 27 del MINVU)
 * y las reparaciones definidas en src/datos/reparaciones.json.
 *
 *   npm run costos
 */
import { readFileSync, writeFileSync } from 'node:fs';

const leer = (ruta) => JSON.parse(readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8'));

const REGION = 'Metropolitana';
const reparaciones = leer('src/datos/reparaciones.json');
const precios = new Map(leer('scraper/web/datos/precios.json').partidas.map((p) => [p.codigo, p]));
const { uf, fecha_uf: fechaUf } = leer('scraper/web/datos/meta.json');

/** Mínimo y máximo entre regiones, sin los valores que se escapan a menos de la mitad o más del doble. */
function rango(partida) {
  const valores = Object.values(partida.precios).filter(
    (v) => v >= partida.mediana_uf / 2 && v <= partida.mediana_uf * 2,
  );
  return [Math.min(...valores), Math.max(...valores)];
}

const filas = reparaciones.map(({ componentes, ...r }) => {
  let unitario = 0;
  let minimo = 0;
  let maximo = 0;
  const regiones = new Set();
  for (const [codigo, cantidad] of componentes) {
    const partida = precios.get(codigo);
    if (!partida) throw new Error(`${r.id}: el código ${codigo} no está en las tablas`);
    const local = partida.precios[REGION];
    const [bajo, alto] = rango(partida);
    const precio = local ?? partida.mediana_uf;
    regiones.add(local ? `Región ${REGION}` : 'mediana nacional');
    unitario += precio * cantidad;
    minimo += Math.min(bajo, precio) * cantidad;
    maximo += Math.max(alto, precio) * cantidad;
  }
  return {
    ...r,
    unitario: Math.round(unitario * uf),
    minimo: Math.round(minimo * uf),
    maximo: Math.round(maximo * uf),
    fuente: {
      nombre: 'Tabla de costos unitarios DS 27, MINVU',
      codigos: componentes.map(([codigo]) => codigo),
      region: [...regiones].join(' y '),
      ufValor: uf,
      ufFecha: fechaUf,
    },
  };
});

writeFileSync(new URL('../src/datos/costos.json', import.meta.url), `${JSON.stringify(filas, null, 2)}\n`);
console.log(`${filas.length} reparaciones, UF ${uf} del ${fechaUf}`);
for (const f of filas) console.log(f.id, f.reparacion.padEnd(58), String(f.unitario).padStart(8), `/${f.unidad}`);
