import { CalendarDays, ChartNoAxesColumn, House, LogOut, MessagesSquare, Settings, Waypoints } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useSWR from 'swr';
import { Link, Redirect, Route, Switch, useLocation } from 'wouter';
import { NOMBRE_ROL } from '../../src/dominio/nombres.ts';
import { type ErrorApi, pedir } from '../compartido/api.ts';
import { Marca } from '../compartido/Marca.tsx';
import { escuchar } from '../compartido/vivo.ts';
import { salir, type Yo } from '../entrada/Portada.tsx';
import { Ajustes } from './Ajustes.tsx';
import { Calendario } from './Calendario.tsx';
import { armarPanel, ContextoPanel, llegoCuadro, type Proyecto, refrescar } from './datos.ts';
import { EnVivo } from './EnVivo.tsx';
import { Gestion } from './Gestion.tsx';
import { Inicio } from './Inicio.tsx';
import { Mensajes } from './Mensajes.tsx';
import { MisInspecciones } from './MisInspecciones.tsx';
import { Traza } from './Traza.tsx';
import { Unidad } from './Unidad.tsx';
import './panel.css';

/** Lo que ve cada persona al abrir el proyecto, según su rol. */
export default function Panel({ proyecto: id }: { proyecto: string }) {
  const { data: yo, error } = useSWR<Yo, ErrorApi>('/yo', pedir);
  if (error) {
    return (
      <main className="entrada">
        <Marca />
        <h1>No se pudo abrir</h1>
        <p>{error.message}.</p>
      </main>
    );
  }
  if (!yo) return null;
  const proyecto = yo.proyectos.find((p) => p.proyecto === id);
  if (!proyecto) return <Redirect to="~/" replace />;
  if (proyecto.rol === 'inspector') return <MisInspecciones proyecto={id} />;
  return <Trabajo proyecto={proyecto} />;
}

const PAGINAS = [
  { a: '/', nombre: 'Inicio', Icono: House },
  { a: '/mensajes', nombre: 'Mensajes', Icono: MessagesSquare },
  { a: '/calendario', nombre: 'Calendario', Icono: CalendarDays },
  { a: '/traza', nombre: 'Traza', Icono: Waypoints },
  { a: '/gestion', nombre: 'Gestión', Icono: ChartNoAxesColumn },
  { a: '/ajustes', nombre: 'Ajustes', Icono: Settings },
];

/** Lo que se junta antes de volver a pedir: confirmar un hallazgo cambia varias tablas a la vez. */
const RESPIRO = 200;

function Trabajo({ proyecto }: { proyecto: Proyecto }) {
  const [conectado, ponerConectado] = useState(false);
  const [mensaje, ponerMensaje] = useState<{ texto: string; tono: 'bien' | 'grave'; n: number } | null>(null);
  const [lugar] = useLocation();
  const contenido = useRef<HTMLElement>(null);
  const { proyecto: id } = proyecto;

  useEffect(() => {
    let espera: ReturnType<typeof setTimeout> | undefined;
    const dejar = escuchar(id, null, {
      cambios(lista) {
        for (const c of lista) if (c.tabla === 'cuadros' && c.inspeccion) llegoCuadro(c.inspeccion, c.id);
        if (lista.every((c) => c.tabla === 'cuadros')) return;
        espera ??= setTimeout(() => {
          espera = undefined;
          void refrescar(id);
        }, RESPIRO);
      },
      conexion(abierta) {
        ponerConectado(abierta);
        // Lo que pasó mientras no había conexión no llega después: se pide de nuevo.
        if (abierta) void refrescar(id);
      },
      sinAcceso: () => window.location.assign('/'),
    });
    return () => {
      clearTimeout(espera);
      dejar();
    };
  }, [id]);

  useEffect(() => {
    if (!mensaje) return;
    const fin = setTimeout(() => ponerMensaje(null), mensaje.tono === 'grave' ? 9000 : 3500);
    return () => clearTimeout(fin);
  }, [mensaje]);

  // En Chrome scrollTo devuelve una promesa: si el efecto la devolviera, React la tomaría por la limpieza.
  useEffect(() => {
    contenido.current?.scrollTo(0, 0);
  }, [lugar]);

  const mostrar = useCallback(
    (texto: string, tono: 'bien' | 'grave' = 'bien') => ponerMensaje((m) => ({ texto, tono, n: (m?.n ?? 0) + 1 })),
    [],
  );
  const enPanel = useMemo(() => armarPanel(proyecto, mostrar), [proyecto, mostrar]);

  return (
    <ContextoPanel value={enPanel}>
      <div className="panel">
        <header className="barra">
          <Link href="/" className="a-inicio" aria-label="Inicio">
            <Marca />
          </Link>
          <p className="de-quien">
            <strong>{proyecto.nombre}</strong>
            <small>{proyecto.organizacion}</small>
          </p>
          <nav aria-label="Secciones">
            {PAGINAS.map(({ a, nombre, Icono }) => (
              <Link key={a} href={a} className={(activa) => (activa ? 'activa' : '')}>
                <Icono size={18} aria-hidden /> {nombre}
              </Link>
            ))}
          </nav>
          <footer>
            <p>
              <strong>{proyecto.quien}</strong>
              <small>{NOMBRE_ROL[proyecto.rol]}</small>
            </p>
            <button type="button" className="boton plano chico" onClick={salir} aria-label="Salir" title="Salir">
              <LogOut size={17} aria-hidden />
            </button>
            <p className={`conexion${conectado ? ' abierta' : ''}`} role="status">
              {conectado ? 'Actualizado en vivo' : 'Conectando…'}
            </p>
          </footer>
        </header>
        <main ref={contenido}>
          <Switch>
            <Route path="/" component={Inicio} />
            <Route path="/unidad/:id">{({ id }) => <Unidad key={id} id={id} />}</Route>
            <Route path="/vivo/:id">{({ id }) => <EnVivo key={id} id={id} />}</Route>
            <Route path="/mensajes" component={Mensajes} />
            <Route path="/calendario" component={Calendario} />
            <Route path="/traza" component={Traza} />
            <Route path="/gestion" component={Gestion} />
            <Route path="/ajustes" component={Ajustes} />
            <Route>
              <Redirect to="/" replace />
            </Route>
          </Switch>
        </main>
        {mensaje && (
          <p key={mensaje.n} className={`mensaje ${mensaje.tono}`} role={mensaje.tono === 'grave' ? 'alert' : 'status'}>
            {mensaje.texto}
          </p>
        )}
      </div>
    </ContextoPanel>
  );
}
