export const SESION = 'tierra_sesion';
export const CELULAR = 'tierra_celular';

export function leerCookie(peticion: Request, nombre: string): string | null {
  for (const parte of (peticion.headers.get('cookie') ?? '').split(';')) {
    const [clave, ...valor] = parte.trim().split('=');
    if (clave === nombre) return valor.join('=');
  }
  return null;
}

export function escribirCookie(peticion: Request, nombre: string, valor: string, vence: Date): string {
  const segura = new URL(peticion.url).protocol === 'https:' ? '; Secure' : '';
  return `${nombre}=${valor}; Path=/; HttpOnly; SameSite=Lax; Expires=${vence.toUTCString()}${segura}`;
}

export const borrarCookie = (peticion: Request, nombre: string) =>
  escribirCookie(peticion, nombre, '', new Date(0));
