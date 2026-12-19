/** Reloj que avanza solo cuando la prueba lo dice. */
export function relojDePrueba(inicio = '2026-12-21T13:00:00.000Z') {
  let t = new Date(inicio).getTime();
  const reloj = () => new Date(t);
  return {
    reloj,
    avanzar: (ms: number) => {
      t += ms;
    },
    poner: (iso: string) => {
      t = new Date(iso).getTime();
    },
  };
}
