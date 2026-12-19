/** Algo que la persona pidió y no corresponde. Su mensaje se muestra tal cual. */
export class Rechazo extends Error {
  readonly estado: number;
  constructor(mensaje: string, estado = 409) {
    super(mensaje);
    this.name = 'Rechazo';
    this.estado = estado;
  }
}

/** Falta una cuenta o una clave del equipo. `falta` es el punto de FALTA.md. */
export class FaltaAcceso extends Error {
  readonly falta: string;
  constructor(mensaje: string, falta: string) {
    super(mensaje);
    this.name = 'FaltaAcceso';
    this.falta = falta;
  }
}
