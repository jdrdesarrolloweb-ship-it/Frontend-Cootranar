import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { gh, type ChecklistDocumental, type DocumentoExigido, type EvaluacionDesempeno, type Programacion } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import {
  Alerta, Badge, Btn, Card, CardHeader, DIAS_SEMANA, Estado, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, VerArchivo, errorMsg, etiqueta, fd, hh,
  lunesISO, hoyCO, sumarDiasISO, useMensaje, usePuedeGestionar,
} from './ghUi';

/** Documentos que exige el cargo: qué falta, qué venció y qué está por verificar. `propio` = autoservicio del trabajador. */
export function ChecklistPanel({ idempleado, propio = false }: { idempleado?: number; propio?: boolean }) {
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const gestiona = puede && !propio;
  const m = useMensaje();
  const [cargar, setCargar] = useState<DocumentoExigido | null>(null);
  const q = useQuery({
    queryKey: ['gh', 'checklist', propio ? 'mi' : idempleado], retry: false,
    queryFn: () => gh.get<ChecklistDocumental>(propio ? '/mi/documentos' : `/empleados/${idempleado}/checklist`),
  });
  const refrescar = () => qc.invalidateQueries({ queryKey: ['gh'] });
  const pedir = useMutation({
    mutationFn: () => gh.post<{ pedidos: string[] }>(`/empleados/${idempleado}/pedir-documentos`),
    onSuccess: (r) => m.ok(`Se le pidieron ${r.pedidos.length} documento(s)`),
    onError: (e) => m.err(e),
  });
  const verificar = useMutation({
    mutationFn: (iddocumento: number) => gh.patch(`/empleados/${idempleado}/documentos/${iddocumento}/verificar`),
    onSuccess: () => { refrescar(); m.ok('Documento verificado'); },
    onError: (e) => m.err(e),
  });
  const d = q.data;
  const faltan = d?.items.some((x) => ['FALTANTE', 'VENCIDO'].includes(x.estado) && x.tipo !== 'CONTRATO_FIRMADO');
  return (
    <Card>
      <CardHeader icon="checklist" title={propio ? 'Mis documentos' : 'Documentos que exige el cargo'}>
        {gestiona && faltan && <Btn small variant="secondary" icon="notifications" disabled={pedir.isPending} onClick={() => pedir.mutate()}>Pedir al trabajador</Btn>}
      </CardHeader>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error ? <p style={{ fontSize: 13, color: '#64748b' }}>{errorMsg(q.error)}</p> : <>
        {!!d?.seguridadSocial.length && <p style={{ fontSize: 13, color: '#b45309', marginTop: 0 }}>Seguridad social incompleta. Falta: {d.seguridadSocial.join(', ')}.</p>}
        <Tabla cargando={q.isLoading} filas={d?.items ?? []} clave={(x) => x.tipo} vacio="El cargo no exige documentos"
          columnas={[
            { label: 'Documento', render: (x) => etiqueta(x.tipo) },
            { label: 'Vence', render: (x) => fd(x.fechavencimiento) },
            { label: 'Estado', render: (x) => <Estado v={x.estado} /> },
            { label: '', align: 'right', render: (x) => (
              <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                {x.url && <VerArchivo url={x.url} />}
                {gestiona && x.estado === 'POR_VERIFICAR' && x.iddocumento && (
                  <Btn small variant="success" icon="check" disabled={verificar.isPending} onClick={() => verificar.mutate(x.iddocumento!)}>Verificar</Btn>
                )}
                {(gestiona || propio) && x.tipo !== 'CONTRATO_FIRMADO' && x.estado !== 'ENTREGADO' && (
                  <Btn small variant="secondary" icon="upload_file" onClick={() => setCargar(x)}>Cargar</Btn>
                )}
              </div>
            ) },
          ]} />
      </>}
      {cargar && <CargarDocumento x={cargar} idempleado={idempleado} propio={propio} onClose={() => setCargar(null)}
        onOk={() => { setCargar(null); refrescar(); m.ok(propio ? 'Documento enviado: Gestión Humana lo verificará' : 'Documento cargado'); }} />}
    </Card>
  );
}

function CargarDocumento({ x, idempleado, propio, onClose, onOk }: { x: DocumentoExigido; idempleado?: number; propio: boolean; onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({ url: null as string | null, fechaexpedicion: '', fechavencimiento: '' });
  const m = useMutation({
    mutationFn: () => gh.post(propio ? '/mi/documentos' : `/empleados/${idempleado}/documentos`, {
      tipo: x.tipo, nombre: etiqueta(x.tipo), url: f.url, fechaexpedicion: f.fechaexpedicion || null, fechavencimiento: f.fechavencimiento || null,
    }),
    onSuccess: onOk,
  });
  return (
    <Modal titulo={`Cargar: ${etiqueta(x.tipo)}`} onClose={onClose} ancho={520}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <Field label="Archivo" required><SubirArchivo value={f.url} propio={propio} idempleado={idempleado} etiquetaBtn="Elegir archivo" onChange={(url) => setF({ ...f, url })} /></Field>
      <Grid cols={2}>
        <Field label="Expedición"><Input type="date" value={f.fechaexpedicion} onChange={(e) => setF({ ...f, fechaexpedicion: e.target.value })} /></Field>
        <Field label="Vencimiento, si tiene"><Input type="date" value={f.fechavencimiento} onChange={(e) => setF({ ...f, fechavencimiento: e.target.value })} /></Field>
      </Grid>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!f.url || m.isPending} onClick={() => m.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

export function TurnosEmpleado({ idempleado }: { idempleado: number }) {
  const [lunes, setLunes] = useState(lunesISO(hoyCO()));
  const hasta = sumarDiasISO(lunes, 13);
  const q = useQuery({
    queryKey: ['gh', 'empleado-turnos', idempleado, lunes],
    queryFn: () => gh.get<{ items: Programacion[] }>(`/empleados/${idempleado}/turnos`, { desde: lunes, hasta }),
  });
  const dia = (f: string) => DIAS_SEMANA[(new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7];
  const total = (q.data?.items ?? []).reduce((a, x) => a + (Number(x.horas) || 0), 0);
  return (
    <Card>
      <CardHeader icon="calendar_view_week" title={`Turnos del ${fd(lunes)} al ${fd(hasta)} · ${hh(total)}`}>
        <Btn small variant="secondary" icon="chevron_left" title="Dos semanas antes" onClick={() => setLunes(sumarDiasISO(lunes, -14))} />
        <Btn small variant="secondary" icon="chevron_right" title="Dos semanas después" onClick={() => setLunes(sumarDiasISO(lunes, 14))} />
      </CardHeader>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Tabla cargando={q.isLoading} filas={q.data?.items ?? []} clave={(x) => x.idprogramacion} vacio="Sin turnos en estas dos semanas"
        columnas={[
          { label: 'Día', render: (x) => <b>{dia(x.fecha)} {fd(x.fecha)}</b> },
          { label: 'Qué', render: (x) => (x.tipo === 'DESCANSO' ? 'Descanso' : x.tipo === 'VIAJE' ? `Viaje · ${x.lugar ?? ''}` : `${x.nombreturno ?? 'Turno'}${x.lugar ? ` · ${x.lugar}` : ''}`) },
          { label: 'Horario', render: (x) => (x.inicio ? `${x.inicio.slice(11, 16)} a ${x.fin?.slice(11, 16)}` : '—') },
          { label: 'Horas', align: 'right', render: (x) => (x.horas ? hh(x.horas) : '—') },
        ]} />
    </Card>
  );
}

export function FormacionEmpleado({ idempleado }: { idempleado: number }) {
  const caps = useQuery({ queryKey: ['gh', 'empleado-formacion', idempleado], queryFn: () => gh.get<any[]>(`/empleados/${idempleado}/formacion`) });
  const evs = useQuery({ queryKey: ['gh', 'empleado-desempeno', idempleado], queryFn: () => gh.get<EvaluacionDesempeno[]>(`/empleados/${idempleado}/desempeno`) });
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {(caps.error || evs.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(caps.error || evs.error) }} />}
      <Card>
        <CardHeader icon="school" title="Formación" />
        <Tabla cargando={caps.isLoading} filas={caps.data ?? []} clave={(k) => k.idcapacitacion} vacio="Sin capacitaciones registradas"
          columnas={[
            { label: 'Tema', render: (k) => <b>{k.tema}</b> },
            { label: 'Categoría', render: (k) => etiqueta(k.categoria) },
            { label: 'Fecha', render: (k) => fd(k.fecha) },
            { label: 'Horas', align: 'right', render: (k) => hh(k.horas) },
            { label: 'Aprobó', render: (k) => <Badge tone={k.aprobo ? 'green' : 'amber'}>{k.aprobo ? 'Sí' : 'Pendiente'}</Badge> },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="grading" title="Desempeño" />
        <Tabla cargando={evs.isLoading} filas={evs.data ?? []} clave={(e) => e.idevaluacion} vacio="Sin evaluaciones finalizadas"
          columnas={[
            { label: 'Ciclo', render: (e) => <b>{e.ciclo}</b> },
            { label: 'Resultado', align: 'right', render: (e) => (e.resultado != null ? `${e.resultado} / 100` : '—') },
            { label: 'Nivel', render: (e) => (e.nivel ? <Estado v={e.nivel} /> : '—') },
            { label: 'Plan de mejora', render: (e) => <span style={{ fontSize: 12 }}>{e.planmejora ?? '—'}</span> },
          ]} />
      </Card>
    </div>
  );
}

export function DotacionEmpleado({ idempleado }: { idempleado: number }) {
  const nav = useNavigate();
  const puede = usePuedeGestionar();
  const [categoria, setCategoria] = useState('');
  const q = useQuery({ queryKey: ['gh', 'empleado-dotacion', idempleado, categoria], queryFn: () => gh.get<any[]>('/sst/entregas', { idempleado, categoria }) });
  return (
    <Card>
      <CardHeader icon="checkroom" title="Dotación y elementos de protección">
        <div style={{ width: 170 }}><Select value={categoria} onChange={setCategoria} vacio="Todo" opciones={['DOTACION', 'EPP']} /></div>
        {puede && <Btn small variant="secondary" icon="open_in_new" onClick={() => nav(`${ROUTES.GH_SST}?tab=epp`)}>Registrar entrega</Btn>}
      </CardHeader>
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(x) => x.identrega} vacio="Sin entregas registradas"
        columnas={[
          { label: 'Fecha', render: (x) => fd(x.fecha) },
          { label: 'Elemento', render: (x) => <>{x.elemento} <Badge>{etiqueta(x.categoria)}</Badge></> },
          { label: 'Cantidad', align: 'right', render: (x) => x.cantidad },
          { label: 'Talla', render: (x) => x.talla ?? '—' },
          { label: 'Reposición', render: (x) => <span style={{ color: x.fechareposicion && x.fechareposicion < hoyCO() ? '#b91c1c' : undefined }}>{fd(x.fechareposicion)}</span> },
          { label: 'Soporte', render: (x) => <VerArchivo url={x.soporteurl} /> },
        ]} />
    </Card>
  );
}
