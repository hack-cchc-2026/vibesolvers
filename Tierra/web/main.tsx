import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Route, Switch } from 'wouter';
import './compartido/estilo.css';
import { Entrar, Invitacion } from './entrada/Entrar.tsx';
import { Portada } from './entrada/Portada.tsx';

// El celular no baja el panel, ni el panel lo de la visita.
const Visita = lazy(() => import('./inspeccion/Visita.tsx'));
const Panel = lazy(() => import('./panel/Panel.tsx'));

// Con esto la visita se abre aunque no haya señal.
if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js').catch(console.warn);

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Switch>
        <Route path="/entrar" component={Entrar} />
        <Route path="/i" component={Invitacion} />
        <Route path="/p/:proyecto/visita/:inspeccion">
          {({ proyecto, inspeccion }) => <Visita key={inspeccion} proyecto={proyecto} inspeccion={inspeccion} />}
        </Route>
        <Route path="/p/:proyecto" nest>
          {({ proyecto }) => <Panel key={proyecto} proyecto={proyecto} />}
        </Route>
        <Route component={Portada} />
      </Switch>
    </Suspense>
  </StrictMode>,
);
