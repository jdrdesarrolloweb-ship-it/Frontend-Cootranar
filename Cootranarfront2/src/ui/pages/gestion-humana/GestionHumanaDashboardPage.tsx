import { useState, type CSSProperties } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type TableroGh, type TarjetaTablero } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Card, CardHeader, Alerta, Badge, errorMsg, BLUE, Encabezado, Input, Select, fd, hoyCO, useAreas, useCiudades, usePuedeGestionar } from './ghUi';

const VISTA_LABEL: Record<string, string> = {
  DIRECCION: 'Vista Dirección', SST: 'Vista SG-SST', LIDER_PESV: 'Vista Líder PESV', JEFE: 'Vista Jefe de área', LECTURA: 'Solo consulta',
};

/** Inicio de Gestión Humana: lo que requiere acción hoy. Salud y disciplinario van solo en números, sin nombres. */
export const GestionHumanaDashboardPage = () => {
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const areas = useAreas(true);
  const ciudades = useCiudades();
  const [idarea, setIdarea] = useState('');
  const [idciudad, setIdciudad] = useState('');
  const [esconduccion, setEsconduccion] = useState('');
  const [mes, setMes] = useState(hoyCO().slice(0, 7));
  const q = useQuery({
    queryKey: ['gh', 'tablero', idarea, idciudad, esconduccion, mes],
    queryFn: () => gh.get<TableroGh>('/tablero', { idarea, idciudad, esconduccion, mes }),
  });
  const d = q.data;

  return (
    <Layout>
      <Encabezado icono="diversity_3" titulo="Gestión Humana" subtitulo={d ? `Lo que requiere acción al ${fd(d.fecha)}` : 'Lo que requiere acción hoy'}>
        {d?.vistaRol && <Badge tone="blue">{VISTA_LABEL[d.vistaRol] ?? d.vistaRol}</Badge>}
        <div style={{ width: 170 }}>
          <Select value={idciudad} onChange={setIdciudad} vacio="Todas las sedes" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} />
        </div>
        <div style={{ width: 185 }}>
          <Select value={idarea} onChange={setIdarea} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} />
        </div>
        <div style={{ width: 155 }}>
          <Select value={esconduccion} onChange={setEsconduccion} vacio="Todos los cargos" opciones={[
            { value: 'true', label: 'Conducción' }, { value: 'false', label: 'Otros cargos' },
          ]} />
        </div>
        <Input type="month" value={mes} max={hoyCO().slice(0, 7)} title="Mes de ingresos, retiros, horas extra y accidentes" style={{ width: 165 }}
          onChange={(e) => e.target.value && setMes(e.target.value)} />
      </Encabezado>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error, 'No se pudo cargar el tablero') }} />}
      {q.isLoading && <Card><p>Cargando…</p></Card>}

      {puede && d && (
        <Card style={{ marginBottom: 16 }}>
          <CardHeader icon="inbox" title="Mis pendientes" />
          {!d.pendientes.length ? <p style={{ fontSize: 13.5, color: '#64748b', margin: 0 }}>No hay aprobaciones que esperen por usted.</p> : (
            <div style={{ display: 'grid', gap: 6 }}>
              {d.pendientes.map((p) => (
                <button key={p.texto} type="button" onClick={() => nav(p.ruta)} style={{
                  display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: 8,
                  background: 'white', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13.5, color: '#0f172a',
                }}>
                  <b style={{ minWidth: 28, textAlign: 'center', color: BLUE, fontSize: 17 }}>{p.valor}</b>
                  <span style={{ flex: 1 }}>{p.texto}</span>
                  <span className="material-symbols-outlined" style={{ fontSize: 18, color: '#94a3b8' }}>chevron_right</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 14 }}>
        {(d?.tarjetas ?? []).map((t) => <Tarjeta key={t.id} t={t} ir={puede || t.ruta !== ROUTES.GH_DISCIPLINARIO ? nav : undefined} />)}
      </div>
    </Layout>
  );
};

const FILA: CSSProperties = { display: 'flex', justifyContent: 'space-between', gap: 10, padding: '4px 0', fontSize: 12.5, color: '#475569', width: '100%' };
const BOTON: CSSProperties = { border: 'none', background: 'none', fontFamily: 'inherit', textAlign: 'left' };

function Tarjeta({ t, ir }: { t: TarjetaTablero; ir?: (ruta: string) => void }) {
  const tono = t.alerta ? '#b91c1c' : BLUE;
  return (
    <Card>
      <button type="button" disabled={!ir} onClick={() => ir?.(t.ruta)} style={{ ...BOTON, display: 'flex', alignItems: 'center', gap: 12, padding: 0, width: '100%', cursor: ir ? 'pointer' : 'default' }}>
        <span className="material-symbols-outlined" style={{ fontSize: 24, color: tono, background: t.alerta ? '#fee2e2' : '#e0e7ff', borderRadius: 9, padding: 7 }}>{t.icono}</span>
        <span style={{ flex: 1 }}>
          <span style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: '#475569' }}>{t.titulo}</span>
          <span style={{ display: 'block', fontSize: 24, fontWeight: 800, color: tono, fontVariantNumeric: 'tabular-nums' }}>{t.valor}</span>
        </span>
      </button>
      <div style={{ borderTop: '1px solid #eef2f6', paddingTop: 6, marginTop: 10 }}>
        {t.detalle.map((x) => {
          const fila = <><span>{x.texto}</span><b style={{ color: '#0f172a', fontVariantNumeric: 'tabular-nums' }}>{x.valor}</b></>;
          return x.ruta && ir
            ? <button key={x.texto} type="button" onClick={() => ir(x.ruta!)} style={{ ...BOTON, ...FILA, color: BLUE, cursor: 'pointer' }}>{fila}</button>
            : <div key={x.texto} style={FILA}>{fila}</div>;
        })}
      </div>
    </Card>
  );
}
