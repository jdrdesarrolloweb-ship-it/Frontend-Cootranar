import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import {
  gh, type ComparendoPesv, type EvaluacionPesv, type Habilitacion, type PruebaPesv, type SiniestroPesv,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Btn, Card, CardHeader, ConductorSelect, Encabezado, Estado, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, TextoLargo, VerArchivo,
  errorMsg, fd, fh, hoyCO, useMensaje, useRolGh,
} from './ghUi';

interface Verificacion { idverificacion: number; fuente: 'RUNT' | 'SIMIT'; fecha: string; resultado: 'SIN_NOVEDAD' | 'CON_NOVEDAD'; detalle: string | null; soporteurl: string | null }
interface Exceso { idexceso: number; fechahora: string; velocidad: number; limite: number; placa: string | null; lugar: string | null; fuente: string; observacion: string | null }
interface Ficha {
  habilitacion: Habilitacion; evaluaciones: EvaluacionPesv[]; pruebas: PruebaPesv[]; comparendos: ComparendoPesv[]; siniestros: SiniestroPesv[];
  verificaciones: Verificacion[]; excesos: Exceso[]; historial: { fecha: string; estado: string; motivos: string[] }[]; disponible: boolean;
}

/** Ficha del conductor: estado PESV y todo lo que lo explica, con registro de consultas RUNT/SIMIT y excesos. */
export const PesvFichaPage = () => {
  const [sp, setSp] = useSearchParams();
  const id = sp.get('id') ?? '';
  const rol = useRolGh();
  const puede = rol.gestiona || rol.liderPesv;
  const m = useMensaje();
  const [modal, setModal] = useState<'consulta' | 'exceso' | null>(null);
  const q = useQuery({ queryKey: ['gh', 'pesv', 'ficha', id], enabled: !!id, queryFn: () => gh.get<Ficha>(`/pesv/conductores/${id}/ficha`) });
  const f = q.data; const h = f?.habilitacion;
  return (
    <Layout>
      <Encabezado icono="id_card" titulo="Ficha del conductor" subtitulo="Estado PESV, consultas RUNT/SIMIT, exámenes, pruebas, siniestros, excesos e historial">
        {puede && f?.disponible && <>
          <Btn variant="secondary" icon="travel_explore" onClick={() => setModal('consulta')}>Registrar consulta RUNT/SIMIT</Btn>
          <Btn variant="secondary" icon="speed" onClick={() => setModal('exceso')}>Registrar exceso</Btn>
        </>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <div style={{ maxWidth: 420 }}><ConductorSelect value={id} onChange={(v) => setSp(v ? { id: v } : {})} /></div>
      </Card>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      {f && h && (
        <>
          <Card>
            <CardHeader icon="traffic" title={`${h.nombrecompleto} · ${h.documento}`}><Estado v={h.estado} /></CardHeader>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: '#475569' }}>
              Licencia {h.numerolicencia ?? '—'} · categoría {h.categorialicencia ?? '—'} · vence {fd(h.fechavencimientolicencia)}
            </p>
            <Tabla filas={h.checks} clave={(k) => k.codigo} columnas={[
              { label: 'Requisito', render: (k) => k.nombre },
              { label: 'Estado', render: (k) => <Estado v={k.estado === 'OK' ? 'CUMPLE' : k.estado === 'ALERTA' ? 'ALERTA' : 'BLOQUEO'} /> },
              { label: 'Detalle', render: (k) => <span style={{ fontSize: 12.5 }}>{k.detalle}</span> },
            ]} />
          </Card>
          {!f.disponible && <Alerta msg={{ tipo: 'err', texto: 'Las consultas RUNT/SIMIT, los excesos y el historial necesitan la migración de operación diaria.' }} />}
          <Grid cols={2}>
            <Card>
              <CardHeader icon="travel_explore" title="Consultas RUNT y SIMIT" />
              <Tabla filas={f.verificaciones} clave={(x) => x.idverificacion} vacio="Sin consultas registradas" columnas={[
                { label: 'Fecha', render: (x) => fd(x.fecha) },
                { label: 'Fuente', render: (x) => x.fuente },
                { label: 'Resultado', render: (x) => <><Estado v={x.resultado === 'SIN_NOVEDAD' ? 'CUMPLE' : 'NO_CUMPLE'} />{x.detalle && <div style={{ fontSize: 11.5, color: '#64748b' }}>{x.detalle}</div>}</> },
                { label: '', render: (x) => <VerArchivo url={x.soporteurl} /> },
              ]} />
            </Card>
            <Card>
              <CardHeader icon="history" title="Historial de estados" />
              <Tabla filas={f.historial} clave={(x) => x.fecha} vacio="El historial empieza con la tarea diaria" columnas={[
                { label: 'Desde', render: (x) => fd(x.fecha) },
                { label: 'Estado', render: (x) => <Estado v={x.estado} /> },
                { label: 'Motivos', render: (x) => <span style={{ fontSize: 12 }}>{x.motivos.join('; ') || '—'}</span> },
              ]} />
            </Card>
            <Card>
              <CardHeader icon="speed" title="Excesos de velocidad (24 meses)" />
              <Tabla filas={f.excesos} clave={(x) => x.idexceso} vacio="Sin excesos" columnas={[
                { label: 'Fecha', render: (x) => fh(x.fechahora) },
                { label: 'Velocidad', align: 'right', render: (x) => <b>{x.velocidad} / {x.limite} km/h</b> },
                { label: 'Dónde', render: (x) => <span style={{ fontSize: 12 }}>{[x.placa, x.lugar, x.fuente].filter(Boolean).join(' · ')}</span> },
              ]} />
            </Card>
            <Card>
              <CardHeader icon="stethoscope" title="Exámenes y evaluaciones" />
              <Tabla filas={f.evaluaciones.filter((x) => x.ultima)} clave={(x) => x.idevaluacion} vacio="Sin evaluaciones" columnas={[
                { label: 'Tipo', render: (x) => <Estado v={x.tipo} /> },
                { label: 'Resultado', render: (x) => <Estado v={x.resultado} /> },
                { label: 'Vence', render: (x) => fd(x.fechavencimiento) },
              ]} />
            </Card>
            <Card>
              <CardHeader icon="local_bar" title="Pruebas de alcohol y sustancias" />
              <Tabla filas={f.pruebas.slice(0, 10)} clave={(x) => x.idprueba} vacio="Sin pruebas" columnas={[
                { label: 'Fecha', render: (x) => fh(x.fechahora) },
                { label: 'Tipo', render: (x) => <Estado v={x.tipo} /> },
                { label: 'Resultado', render: (x) => <Estado v={x.resultado} /> },
              ]} />
            </Card>
            <Card>
              <CardHeader icon="car_crash" title="Siniestros y comparendos" />
              <Tabla filas={[
                ...f.siniestros.map((x) => ({ k: `s${x.idsiniestro}`, fecha: x.fechahora.slice(0, 10), que: `Siniestro · ${x.lugar}`, estado: x.estado })),
                ...f.comparendos.map((x) => ({ k: `c${x.idcomparendo}`, fecha: x.fecha, que: `Comparendo ${x.numero}`, estado: x.estado })),
              ].sort((a, b) => b.fecha.localeCompare(a.fecha))} clave={(x) => x.k} vacio="Sin registros" columnas={[
                { label: 'Fecha', render: (x) => fd(x.fecha) },
                { label: 'Qué', render: (x) => x.que },
                { label: 'Estado', render: (x) => <Estado v={x.estado} /> },
              ]} />
            </Card>
          </Grid>
        </>
      )}
      {modal === 'consulta' && h && <ConsultaModal idempleado={h.idempleado} onClose={() => setModal(null)} onOk={() => { setModal(null); m.ok('Consulta registrada'); }} />}
      {modal === 'exceso' && h && <ExcesoModal idempleado={h.idempleado} onClose={() => setModal(null)} onOk={() => { setModal(null); m.ok('Exceso registrado'); }} />}
    </Layout>
  );
};

function ConsultaModal({ idempleado, onClose, onOk }: { idempleado: number; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ fuente: 'RUNT', fecha: hoyCO(), resultado: 'SIN_NOVEDAD', detalle: '', soporteurl: '' });
  const r = useMutation({
    mutationFn: () => gh.post('/pesv/verificaciones', { ...f, idempleado, detalle: f.detalle || null, soporteurl: f.soporteurl || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv'] }); onOk(); },
  });
  const novedad = f.resultado === 'CON_NOVEDAD';
  return (
    <Modal titulo="Consulta en RUNT o SIMIT" onClose={onClose} ancho={560}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Fuente" required><Select value={f.fuente} onChange={(v) => setF({ ...f, fuente: v })} opciones={['RUNT', 'SIMIT']} /></Field>
        <Field label="Fecha de la consulta" required><Input type="date" max={hoyCO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></Field>
        <Field label="Resultado" required><Select value={f.resultado} onChange={(v) => setF({ ...f, resultado: v })} opciones={['SIN_NOVEDAD', 'CON_NOVEDAD']} /></Field>
        <Field label="Soporte (pantallazo o PDF)"><SubirArchivo value={f.soporteurl} idempleado={idempleado} onChange={(u) => setF({ ...f, soporteurl: u ?? '' })} /></Field>
      </Grid>
      <Field label="Detalle de la novedad" required={novedad}><TextoLargo value={f.detalle} maxLength={500} onChange={(e) => setF({ ...f, detalle: e.target.value })} /></Field>
      {novedad && f.fuente === 'RUNT' && <p style={{ fontSize: 12.5, color: '#b91c1c' }}>Una novedad en el RUNT (licencia suspendida o cancelada) inhabilita al conductor y no admite excepción.</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={(novedad && !f.detalle.trim()) || r.isPending} onClick={() => r.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}

function ExcesoModal({ idempleado, onClose, onOk }: { idempleado: number; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ fechahora: `${hoyCO()}T08:00`, velocidad: '', limite: '80', lugar: '', fuente: 'GPS', observacion: '' });
  const r = useMutation({
    mutationFn: () => gh.post('/pesv/excesos', {
      idempleado, fechahora: f.fechahora, velocidad: Number(f.velocidad), limite: Number(f.limite), lugar: f.lugar || null, fuente: f.fuente, observacion: f.observacion || null,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'pesv'] }); onOk(); },
  });
  return (
    <Modal titulo="Exceso de velocidad" onClose={onClose} ancho={560}>
      {r.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(r.error) }} />}
      <Grid cols={2}>
        <Field label="Fecha y hora" required><Input type="datetime-local" value={f.fechahora} onChange={(e) => setF({ ...f, fechahora: e.target.value })} /></Field>
        <Field label="Fuente" required><Select value={f.fuente} onChange={(v) => setF({ ...f, fuente: v })} opciones={['GPS', 'REPORTE', 'AUTORIDAD']} /></Field>
        <Field label="Velocidad (km/h)" required><Input type="number" min={1} max={250} value={f.velocidad} onChange={(e) => setF({ ...f, velocidad: e.target.value })} /></Field>
        <Field label="Límite de la vía (km/h)" required><Input type="number" min={1} max={200} value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} /></Field>
      </Grid>
      <Field label="Lugar"><Input value={f.lugar} maxLength={200} onChange={(e) => setF({ ...f, lugar: e.target.value })} /></Field>
      <Field label="Observación"><Input value={f.observacion} maxLength={300} onChange={(e) => setF({ ...f, observacion: e.target.value })} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!(Number(f.velocidad) > Number(f.limite)) || r.isPending} onClick={() => r.mutate()}>Registrar</Btn>
      </div>
    </Modal>
  );
}
