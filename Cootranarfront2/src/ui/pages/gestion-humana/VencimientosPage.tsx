import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type VencimientoContrato } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Alerta, Btn, Card, Encabezado, Estado, Select, Tabla, errorMsg, exportarExcel, etiqueta, fd, useMensaje, usePuedeGestionar } from './ghUi';
import { ContratoDetalleModal } from './ContratoModales';
import { RegistroContratoModal, useGenerarDocumento } from './ContratoDocumentos';

/** Contratos y períodos de prueba por decidir, contratos sin firma y los que se acercan al máximo legal. */
export const VencimientosPage = () => {
  const nav = useNavigate();
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [dias, setDias] = useState('60');
  const [clase, setClase] = useState('');
  const [ver, setVer] = useState<number | null>(null);
  const [carta, setCarta] = useState<VencimientoContrato | null>(null);
  const q = useQuery({
    queryKey: ['gh', 'contratos', 'vencimientos', dias],
    queryFn: () => gh.get<{ items: VencimientoContrato[] }>('/contratos/vencimientos', { dias }),
  });
  const generar = useGenerarDocumento((e) => m.err(e));
  const prorrogar = useMutation({
    mutationFn: () => gh.post<{ hechas: { numero: string }[]; revisar: { numero: string; motivo: string }[] }>('/contratos/prorrogas-automaticas'),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh'] });
      const hechas = r.hechas.length ? `${r.hechas.length} prórroga(s) registrada(s)` : 'No había contratos vencidos por prorrogar';
      m.ok([hechas, ...r.revisar.map((x) => `${x.numero}: ${x.motivo}`)].join('. '));
    },
    onError: (e) => m.err(e),
  });
  const todos = q.data?.items ?? [];
  const filas = todos.filter((x) => !clase || x.clase === clase);
  const vencidos = todos.some((x) => x.clase === 'PLAZO' && x.tipo === 'FIJO' && x.dias < 0);
  const exportar = () => exportarExcel('vencimientos-contratos', [{
    nombre: 'Vencimientos', filas: filas.map((x) => ({
      Contrato: x.numero, Trabajador: x.empleado, Documento: x.documento, Cargo: x.cargo, Asunto: etiqueta(x.clase), Fecha: fd(x.fecha), Días: x.dias, 'Qué hacer': x.detalle,
    })),
  }]);

  return (
    <Layout>
      <Encabezado icono="event_upcoming" titulo="Vencimientos de contratos" subtitulo="Qué hay que decidir y hasta cuándo">
        <Btn variant="secondary" icon="contract" onClick={() => nav(ROUTES.GH_CONTRATOS)}>Contratos</Btn>
        <Btn variant="secondary" icon="download" disabled={!filas.length} onClick={exportar}>Excel</Btn>
        {puede && vencidos && <Btn icon="event_repeat" disabled={prorrogar.isPending} onClick={() => prorrogar.mutate()}>Registrar prórrogas vencidas</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ width: 180 }}><Select value={dias} onChange={setDias} opciones={['30', '45', '60', '90'].map((d) => ({ value: d, label: `Próximos ${d} días` }))} /></div>
          <div style={{ width: 220 }}><Select value={clase} onChange={setClase} vacio="Todos los asuntos" opciones={['PLAZO', 'PRUEBA', 'SIN_FIRMA', 'MAXIMO_LEGAL']} /></div>
        </div>
        <Tabla cargando={q.isLoading} filas={filas} clave={(x) => `${x.idcontrato}-${x.clase}`} vacio="Nada por decidir en este período" onFila={(x) => setVer(x.idcontrato)}
          columnas={[
            { label: 'Trabajador', render: (x) => <><b>{x.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{x.numero} · {x.cargo}</div></> },
            { label: 'Asunto', render: (x) => <Estado v={x.clase} /> },
            { label: 'Fecha', render: (x) => fd(x.fecha) },
            { label: 'Días', align: 'right', render: (x) => <b style={{ color: x.dias < 0 ? '#b91c1c' : x.dias <= 30 ? '#b45309' : undefined }}>{x.dias}</b> },
            { label: 'Qué hacer', render: (x) => <span style={{ fontSize: 12.5 }}>{x.detalle}</span> },
            { label: '', align: 'right', render: (x) => puede && x.puedecarta && (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }} onClick={(e) => e.stopPropagation()}>
                <Btn small variant="secondary" icon="print" disabled={generar.isPending} onClick={() => generar.mutate({ idcontrato: x.idcontrato, codigo: 'CARTA_NO_PRORROGA' })}>Carta</Btn>
                <Btn small variant="ghost" icon="upload_file" onClick={() => setCarta(x)}>Registrar entrega</Btn>
              </div>
            ) },
          ]} />
      </Card>
      {ver && <ContratoDetalleModal id={ver} onClose={() => setVer(null)} />}
      {carta && <RegistroContratoModal idcontrato={carta.idcontrato} idempleado={carta.idempleado} registro="no-prorroga" onClose={() => setCarta(null)}
        onOk={() => { setCarta(null); m.ok('Carta registrada: el contrato termina en su fecha'); }} />}
    </Layout>
  );
};
