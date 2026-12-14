import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ROUTES } from '../../../shared/constants';
import { gh, type TramiteDetalle, type TramiteFila, type TramiteItem } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Avisos, Badge, Btn, Card, Check, EmpleadoPicker, Encabezado, Estado, Field, Grid, Input, Modal,
  Select, SubirArchivo, Tabla, Tabs, TextoLargo, VerArchivo, errorMsg, etiqueta, fd, hoyCO, pedirMotivo, useCatalogos,
  useMensaje, usePuedeGestionar, useTabUrl,
} from './ghUi';

type Tab = 'abiertos' | 'ingresos' | 'retiros' | 'todos';
const TABS: readonly Tab[] = ['abiertos', 'ingresos', 'retiros', 'todos'];

export const TramitesPage = () => {
  const puede = usePuedeGestionar();
  const [tab, setTab] = useTabUrl<Tab>('abiertos', TABS);
  const m = useMensaje();
  const [nuevo, setNuevo] = useState<'INGRESO' | 'RETIRO' | null>(null);
  const [verId, setVerId] = useState<number | null>(null);

  const params = tab === 'abiertos' ? { estado: 'ABIERTO' }
    : tab === 'ingresos' ? { tipo: 'INGRESO' }
      : tab === 'retiros' ? { tipo: 'RETIRO' } : {};
  const lista = useQuery({ queryKey: ['gh', 'tramites', params], queryFn: () => gh.get<TramiteFila[]>('/tramites', params) });

  return (
    <Layout>
      <Encabezado icono="fact_check" titulo="Ingreso y retiro (paz y salvo)" subtitulo="Listas de verificación por área con chequeo automático de documentos, exámenes, préstamos y liquidación">
        {puede && <>
          <Btn variant="secondary" icon="person_add" onClick={() => setNuevo('INGRESO')}>Nuevo ingreso</Btn>
          <Btn icon="person_remove" onClick={() => setNuevo('RETIRO')}>Iniciar retiro</Btn>
        </>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'abiertos', label: 'Abiertos', icon: 'pending_actions' },
        { id: 'ingresos', label: 'Ingresos', icon: 'login' },
        { id: 'retiros', label: 'Retiros', icon: 'logout' },
        { id: 'todos', label: 'Todos', icon: 'list' },
      ]} />
      <Card>
        <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(t) => t.idtramite} onFila={(t) => setVerId(t.idtramite)} vacio="Sin trámites en esta vista"
          columnas={[
            { label: 'Tipo', render: (t) => <Badge tone={t.tipo === 'INGRESO' ? 'blue' : 'amber'}>{etiqueta(t.tipo)}</Badge> },
            { label: 'Empleado', render: (t) => <><b>{t.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{t.documento} · {t.cargo ?? '—'}</div></> },
            { label: 'Fecha', render: (t) => fd(t.fecha) },
            { label: 'Avance', render: (t) => <><b>{t.resueltos} / {t.items}</b>{t.obligatoriospendientes > 0 && <span style={{ color: '#b45309', fontSize: 12 }}> ({t.obligatoriospendientes} oblig. pend.)</span>}</> },
            { label: 'Motivo', render: (t) => t.motivo ? etiqueta(t.motivo) : '—' },
            { label: 'Estado', render: (t) => <Estado v={t.estado} /> },
          ]} />
      </Card>
      {nuevo && <NuevoTramiteModal tipo={nuevo} onClose={() => setNuevo(null)} onOk={(t) => { setNuevo(null); m.ok(t); }} />}
      {verId && <TramiteDetalleModal idtramite={verId} onClose={() => setVerId(null)} onOk={m.ok} />}
    </Layout>
  );
};

function NuevoTramiteModal({ tipo, onClose, onOk }: { tipo: 'INGRESO' | 'RETIRO'; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [fecha, setFecha] = useState(hoyCO());
  const [motivo, setMotivo] = useState('RENUNCIA');
  const [terminarContrato, setTerminar] = useState(true);
  const [observacion, setObs] = useState('');
  const [avisos, setAvisos] = useState<string[]>([]);

  const mut = useMutation({
    mutationFn: () => tipo === 'RETIRO'
      ? gh.post<TramiteDetalle>('/tramites/retiro', { idempleado: emp?.idempleado, fecha, motivo, terminarContrato, observacion })
      : gh.post<TramiteDetalle>('/tramites', { tipo: 'INGRESO', idempleado: emp?.idempleado, fecha, observacion }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh', 'tramites'] });
      if (r.avisos?.length) { setAvisos(r.avisos); } else { onOk(tipo === 'RETIRO' ? 'Retiro iniciado' : 'Trámite de ingreso abierto'); }
    },
  });

  return (
    <Modal titulo={tipo === 'RETIRO' ? 'Iniciar retiro y paz y salvo' : 'Nuevo trámite de ingreso'} onClose={onClose} ancho={600}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Avisos avisos={avisos} />
      <Field label="Empleado" required><EmpleadoPicker value={emp} onChange={setEmp} /></Field>
      <Grid cols={2}>
        <Field label={tipo === 'RETIRO' ? 'Fecha de retiro' : 'Fecha de ingreso'} required><Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Field>
        {tipo === 'RETIRO' && <Field label="Motivo de terminación" required><Select value={motivo} onChange={setMotivo} opciones={cat.data?.motivosTerminacion ?? ['RENUNCIA', 'MUTUO_ACUERDO', 'SIN_JUSTA_CAUSA', 'JUSTA_CAUSA']} /></Field>}
      </Grid>
      {tipo === 'RETIRO' && (
        <div style={{ margin: '6px 0' }}>
          <Check label="Terminar el contrato vigente automáticamente con esta fecha y motivo" checked={terminarContrato} onChange={setTerminar} />
        </div>
      )}
      <Field label="Observación"><TextoLargo rows={2} value={observacion} onChange={(e) => setObs(e.target.value)} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cerrar</Btn>
        <Btn disabled={!emp || mut.isPending} onClick={() => mut.mutate()}>{tipo === 'RETIRO' ? 'Iniciar retiro' : 'Abrir ingreso'}</Btn>
      </div>
    </Modal>
  );
}

function TramiteDetalleModal({ idtramite, onClose, onOk }: { idtramite: number; onClose: () => void; onOk: (t: string) => void }) {
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'tramite', idtramite], queryFn: () => gh.get<TramiteDetalle>(`/tramites/${idtramite}`) });
  const t = q.data;
  const [editItem, setEditItem] = useState<TramiteItem | null>(null);
  const [nuevoArea, setNuevoArea] = useState('');
  const [nuevoDesc, setNuevoDesc] = useState('');

  const cerrar = useMutation({
    mutationFn: () => gh.patch(`/tramites/${idtramite}/cerrar`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'tramites'] }); qc.invalidateQueries({ queryKey: ['gh', 'tramite', idtramite] }); onOk('Trámite cerrado (paz y salvo completo)'); },
  });
  const anular = useMutation({
    mutationFn: (motivo: string) => gh.patch(`/tramites/${idtramite}/anular`, { motivo }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'tramites'] }); qc.invalidateQueries({ queryKey: ['gh', 'tramite', idtramite] }); onOk('Trámite anulado'); },
  });
  const agregar = useMutation({
    mutationFn: () => gh.post(`/tramites/${idtramite}/items`, { area: nuevoArea, descripcion: nuevoDesc }),
    onSuccess: () => { setNuevoArea(''); setNuevoDesc(''); qc.invalidateQueries({ queryKey: ['gh', 'tramite', idtramite] }); },
  });
  const eliminarItem = useMutation({
    mutationFn: (iditem: number) => gh.del(`/tramites/items/${iditem}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gh', 'tramite', idtramite] }),
  });

  return (
    <Modal titulo={t ? `${etiqueta(t.tipo)} — ${t.empleado}` : 'Trámite'} onClose={onClose} ancho={880}>
      {!t ? <p>Cargando…</p> : (
        <div style={{ display: 'grid', gap: 12 }}>
          {(cerrar.error || anular.error || agregar.error || eliminarItem.error) && (
            <Alerta msg={{ tipo: 'err', texto: errorMsg(cerrar.error || anular.error || agregar.error || eliminarItem.error) }} />
          )}
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
            <div>
              <Estado v={t.estado} /> · <b>Fecha:</b> {fd(t.fecha)} · <b>Contrato:</b> {t.numerocontrato ?? 'Sin contrato'} ({t.estadocontrato ? etiqueta(t.estadocontrato) : '—'})
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {t.tipo === 'RETIRO' && <Btn small variant="secondary" icon="payments" onClick={() => nav(ROUTES.CONT_NOMINA)}>Ir a Liquidación (Nómina)</Btn>}
              {puede && t.estado === 'ABIERTO' && <>
                <Btn small variant="success" icon="task_alt" disabled={cerrar.isPending} onClick={() => cerrar.mutate()}>Cerrar paz y salvo</Btn>
                <Btn small variant="danger" icon="cancel" onClick={() => { const m = pedirMotivo('anular el trámite'); if (m) anular.mutate(m); }}>Anular</Btn>
              </>}
            </div>
          </div>

          <Tabla filas={t.items} clave={(i) => i.iditem}
            columnas={[
              { label: 'Área', render: (i) => <b>{i.area}</b> },
              {
                label: 'Verificación / ítem', render: (i) => (
                  <>
                    <div>{i.descripcion} {i.obligatorio && <span style={{ color: '#b91c1c', fontSize: 11 }}>*</span>}</div>
                    {i.verificacion && (
                      <div style={{ fontSize: 11.5, color: i.verificacion.cumple === true ? '#15803d' : i.verificacion.cumple === false ? '#b91c1c' : '#64748b' }}>
                        Sistema: {i.verificacion.detalle}
                      </div>
                    )}
                    {i.observacion && <div style={{ fontSize: 11.5, color: '#475569' }}>Nota: {i.observacion}</div>}
                  </>
                ),
              },
              { label: 'Soporte', render: (i) => <VerArchivo url={i.soporteurl} /> },
              { label: 'Estado', render: (i) => <Estado v={i.estado} /> },
              {
                label: '', align: 'right', render: (i) => puede && t.estado === 'ABIERTO' && (
                  <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                    <Btn small variant="secondary" icon="edit" onClick={() => setEditItem(i)}>Actualizar</Btn>
                    {!i.codigo && <Btn small variant="ghost" icon="delete" onClick={() => eliminarItem.mutate(i.iditem)} />}
                  </div>
                ),
              },
            ]} />

          {puede && t.estado === 'ABIERTO' && (
            <div style={{ display: 'flex', gap: 8, background: '#f8fafc', padding: 10, borderRadius: 8 }}>
              <Input placeholder="Área (ej. Sistemas)" value={nuevoArea} onChange={(e) => setNuevoArea(e.target.value)} style={{ width: 180 }} />
              <Input placeholder="Nuevo ítem de verificación…" value={nuevoDesc} onChange={(e) => setNuevoDesc(e.target.value)} />
              <Btn small variant="secondary" icon="add" disabled={!nuevoArea.trim() || !nuevoDesc.trim() || agregar.isPending} onClick={() => agregar.mutate()}>Agregar ítem</Btn>
            </div>
          )}
        </div>
      )}
      {editItem && t && <ItemModal item={editItem} idempleado={t.idempleado} onClose={() => setEditItem(null)} onOk={() => { setEditItem(null); qc.invalidateQueries({ queryKey: ['gh', 'tramite', idtramite] }); qc.invalidateQueries({ queryKey: ['gh', 'tramites'] }); }} />}
    </Modal>
  );
}

function ItemModal({ item, idempleado, onClose, onOk }: { item: TramiteItem; idempleado: number; onClose: () => void; onOk: () => void }) {
  const [estado, setEstado] = useState(item.estado);
  const [observacion, setObs] = useState(item.observacion ?? '');
  const [soporteurl, setSoporte] = useState<string | null>(item.soporteurl);
  const mut = useMutation({
    mutationFn: () => gh.patch(`/tramites/items/${item.iditem}`, { estado, observacion: observacion || undefined, soporteurl }),
    onSuccess: onOk,
  });
  return (
    <Modal titulo={`${item.area} — ${item.descripcion}`} onClose={onClose} ancho={520}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Estado" required><Select value={estado} onChange={(v) => setEstado(v as TramiteItem['estado'])} opciones={['PENDIENTE', 'CUMPLIDO', 'NO_APLICA']} /></Field>
      <Field label="Observación" required={estado === 'NO_APLICA' && item.obligatorio}><TextoLargo rows={2} value={observacion} onChange={(e) => setObs(e.target.value)} /></Field>
      <Field label="Soporte"><SubirArchivo value={soporteurl} onChange={setSoporte} idempleado={idempleado} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn disabled={mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
