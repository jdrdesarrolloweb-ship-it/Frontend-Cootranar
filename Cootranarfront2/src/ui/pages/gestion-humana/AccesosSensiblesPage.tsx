import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh, type ConsultaSensible, type Paginado } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Card, Encabezado, Input, Paginador, Select, Tabla, errorMsg, fh, hoyCO, sumarDiasISO } from './ghUi';

const CATEGORIAS: Record<string, string> = {
  SALUD: 'Salud', PRUEBAS: 'Alcohol y sustancias', ACOSO: 'Quejas de acoso', DISCIPLINARIO: 'Disciplinario', PROTECCION: 'Estabilidad reforzada',
};

/** Quién consultó datos sensibles del personal (Ley 1581 de 2012). Solo administrador. */
export const AccesosSensiblesPage = () => {
  const [desde, setDesde] = useState(sumarDiasISO(hoyCO(), -30));
  const [hasta, setHasta] = useState(hoyCO());
  const [categoria, setCategoria] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: ['gh', 'consultas-sensibles', desde, hasta, categoria, page], enabled: !!desde && !!hasta,
    queryFn: () => gh.get<Paginado<ConsultaSensible>>('/consultas-sensibles', { desde, hasta, categoria, page, limit: 50 }),
  });
  const filtro = (fn: (v: string) => void) => (v: string) => { fn(v); setPage(1); };
  return (
    <Layout>
      <Encabezado icono="visibility_lock" titulo="Consultas a datos sensibles" subtitulo="Quién vio información de salud, pruebas, acoso, procesos disciplinarios y fueros (Ley 1581 de 2012)" />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', padding: 14 }}>
          <Input type="date" title="Desde" value={desde} max={hasta} onChange={(e) => filtro(setDesde)(e.target.value)} style={{ width: 160 }} />
          <Input type="date" title="Hasta" value={hasta} max={hoyCO()} onChange={(e) => filtro(setHasta)(e.target.value)} style={{ width: 160 }} />
          <div style={{ width: 220 }}>
            <Select value={categoria} onChange={filtro(setCategoria)} vacio="Todos los datos" opciones={Object.entries(CATEGORIAS).map(([value, label]) => ({ value, label }))} />
          </div>
        </div>
        <Tabla cargando={q.isLoading} filas={q.data?.items ?? []} clave={(x) => x.idconsulta} vacio="Sin consultas en estas fechas"
          columnas={[
            { label: 'Fecha', render: (x) => fh(x.fecha) },
            { label: 'Usuario', render: (x) => <b>{x.usuario || '—'}</b> },
            { label: 'Consultó', render: (x) => CATEGORIAS[x.categoria] ?? x.categoria },
            { label: 'De', render: (x) => x.empleado ?? 'Listado general' },
          ]} />
        {q.data && <Paginador pagina={q.data.paginacion.paginaActual} totalPaginas={q.data.paginacion.totalPaginas} total={q.data.paginacion.total} onCambio={setPage} />}
      </Card>
    </Layout>
  );
};
