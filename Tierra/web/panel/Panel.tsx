import { MisInspecciones } from './MisInspecciones.tsx';

export default function Panel({ proyecto }: { proyecto: string }) {
  return <MisInspecciones proyecto={proyecto} />;
}
