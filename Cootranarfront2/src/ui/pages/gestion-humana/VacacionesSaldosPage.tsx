import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Badge, Btn, Card, Check, Encabezado, Input, Select, Tabla, errorMsg, exportarExcel, fd, useAreas } from './ghUi';

interface SaldoFila {
  idempleado: number; empleado: string; documento: string; cargo: string | null; area: string | null; fechaingreso: string;
  causados: number; disfrutados: number; programados: number; solicitados: number; compensados: number; pendientes: number;
  periodos: number; acumuladas: boolean;
}
const n = (v: number) => v.toLocaleString('es-CO', { maximumFractionDigits: 2 });

/** Saldo de vacaciones de todo el personal: causados, disfrutados, programados, compensados y pendientes. */
export const VacacionesSaldosPage = () => {
  const areas = useAreas(true);
  const [idarea, setIdarea] = useState('');
  const [texto, setTexto] = useState('');
  const [soloAcumuladas, setSoloAcumuladas] = useState(false);
  const q = useQuery({
    queryKey: ['gh', 'vacaciones', 'saldos', idarea],
    queryFn: () => gh.get<{ corte: string; diasAnio: number; items: SaldoFila[]; acumuladas: number }>('/ausencias/vacaciones', { idarea }),
  });
  const t = texto.trim().toLowerCase();
  const filas = (q.data?.items ?? []).filter((x) => (!soloAcumuladas || x.acumuladas) && (!t || x.empleado.toLowerCase().includes(t) || x.documento.includes(t)));
  const exportar = () => exportarExcel('saldos-vacaciones', [{
    nombre: 'Vacaciones', filas: filas.map((x) => ({
      Documento: x.documento, Empleado: x.empleado, Área: x.area ?? '', Ingreso: fd(x.fechaingreso), Causados: x.causados, Disfrutados: x.disfrutados,
      Programados: x.programados, Compensados: x.compensados, Pendientes: x.pendientes, Solicitados: x.solicitados, Períodos: x.periodos,
    })),
  }]);
  return (
    <Layout>
      <Encabezado icono="beach_access" titulo="Saldos de vacaciones" subtitulo={q.data ? `Corte ${fd(q.data.corte)} · ${q.data.diasAnio} días hábiles por año de servicio` : undefined}>
        <Btn variant="secondary" icon="download" disabled={!filas.length} onClick={exportar}>Excel</Btn>
      </Encabezado>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {!!q.data?.acumuladas && (
        <Alerta msg={{ tipo: 'err', texto: `${q.data.acumuladas} persona(s) tienen más de un período de vacaciones acumulado: prográmelas (CST art. 187).` }} />
      )}
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: '1 1 220px' }}><Input placeholder="Buscar por nombre o documento…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div style={{ width: 220 }}><Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} /></div>
          <Check label="Solo con más de un período" checked={soloAcumuladas} onChange={setSoloAcumuladas} />
        </div>
        <Tabla cargando={q.isLoading} filas={filas} clave={(x) => x.idempleado} vacio="Sin personal con contrato vigente"
          columnas={[
            { label: 'Trabajador', render: (x) => <><b>{x.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{x.documento} · ingreso {fd(x.fechaingreso)}</div></> },
            { label: 'Causados', align: 'right', render: (x) => n(x.causados) },
            { label: 'Disfrutados', align: 'right', render: (x) => n(x.disfrutados) },
            { label: 'Programados', align: 'right', render: (x) => n(x.programados) },
            { label: 'Compensados', align: 'right', render: (x) => n(x.compensados) },
            { label: 'Pendientes', align: 'right', render: (x) => <b style={{ color: x.pendientes < 0 ? '#b91c1c' : undefined }}>{n(x.pendientes)}</b> },
            { label: 'Solicitados', align: 'right', render: (x) => (x.solicitados ? n(x.solicitados) : '—') },
            { label: '', render: (x) => (x.acumuladas ? <Badge tone="red">{n(x.periodos)} períodos</Badge> : x.pendientes < 0 ? <Badge tone="amber">Anticipadas</Badge> : null) },
          ]} />
      </Card>
    </Layout>
  );
};
