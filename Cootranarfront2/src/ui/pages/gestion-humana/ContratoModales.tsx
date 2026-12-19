import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type Contrato, type ContratoOSolicitud } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Btn, Badge, Field, Grid, Modal, Tabla, Select, Input, TextoLargo, Check, Avisos, Estado, EmpleadoPicker,
  useCatalogos, useCargos, useCiudades, usePuedeGestionar, errorMsg, money, etiqueta, fd, hoyCO, VerArchivo,
} from './ghUi';
import { DocumentosDelContrato, useGenerarDocumento } from './ContratoDocumentos';
import { RequisitosTerminacionView, SIN_AUTORIZACION, useRequisitosTerminacion } from './Protecciones';

export const POR_APROBAR = 'Quedó pendiente de aprobación: debe revisarlo otra persona en Aprobaciones';
const CON_FIN = ['FIJO', 'APRENDIZAJE', 'PRACTICAS'];
const sumarDiasISO = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const sumarMesesISO = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const diasEntre = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000) + 1;

const CAMPOS_CAMBIO: Record<string, string> = {
  salario: 'Salario', idcargo: 'Cargo', jornada: 'Jornada', salariointegral: 'Salario integral', auxiliotransporte: 'Auxilio de transporte',
  idciudad: 'Ciudad', descripcionobra: 'Obra o labor', fechafin: 'Fecha de terminación',
};
const valorCambio = (campo: string, v: unknown, cargos: { idcargo: number; nombre: string }[]) => {
  if (v === null || v === undefined) return '—';
  if (campo === 'salario') return money(v);
  if (campo === 'idcargo') return cargos.find((c) => c.idcargo === Number(v))?.nombre ?? `#${v}`;
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (campo === 'fechafin') return fd(v);
  return etiqueta(v);
};

/** Nuevo contrato (empleado fijo o a elegir). */
export function NuevoContratoModal({ empleado, onClose, onOk }: {
  empleado?: { idempleado: number; nombrecompleto: string } | null; onClose: () => void; onOk: (k: ContratoOSolicitud) => void;
}) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const cargos = useCargos(true);
  const ciudades = useCiudades();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(empleado ?? null);
  const [f, setF] = useState({
    idcargo: '', tipo: 'FIJO', jornada: 'COMPLETA', salario: '', salariointegral: false, auxiliotransporte: true,
    fechainicio: hoyCO(), fechafin: '', fechafinprueba: '', idciudad: '', descripcionobra: '', observacion: '', justificacion: '',
  });
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const cargo = (cargos.data ?? []).find((c) => c.idcargo === Number(f.idcargo));
  const conFin = CON_FIN.includes(f.tipo);
  const sinPlazas = !!cargo && !cargo.vacantes;
  const crear = useMutation({
    mutationFn: () => gh.post<ContratoOSolicitud>('/contratos', {
      ...f, idempleado: emp?.idempleado, idcargo: Number(f.idcargo), salario: Number(f.salario),
      fechafin: conFin ? f.fechafin || null : null, fechafinprueba: f.fechafinprueba || null, idciudad: f.idciudad ? Number(f.idciudad) : null,
    }),
    onSuccess: (k) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(k); },
  });
  // Período de prueba sugerido: 2 meses, o 1/5 del término si es fijo menor a un año (CST art. 78).
  const sugerirPrueba = () => {
    if (!f.fechainicio) return;
    let fin = sumarDiasISO(sumarMesesISO(f.fechainicio, 2), -1);
    if (f.tipo === 'FIJO' && f.fechafin && f.fechafin < sumarMesesISO(f.fechainicio, 12)) {
      const quinta = Math.floor(diasEntre(f.fechainicio, f.fechafin) / 5);
      const alt = sumarDiasISO(f.fechainicio, quinta - 1);
      if (alt < fin) fin = alt;
    }
    set('fechafinprueba')(fin);
  };
  const listo = emp && f.idcargo && f.salario && f.fechainicio && (!conFin || f.fechafin) && (f.tipo !== 'OBRA_LABOR' || f.descripcionobra) && (!sinPlazas || f.justificacion.trim());
  return (
    <Modal titulo="Nuevo contrato" onClose={onClose} ancho={860}>
      {crear.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(crear.error, 'No se pudo crear el contrato') }} />}
      <Grid cols={3}>
        <Field label="Empleado" required style={{ gridColumn: 'span 2' }}>
          {empleado ? <Input value={empleado.nombrecompleto} disabled /> : <EmpleadoPicker value={emp} onChange={(e) => setEmp(e)} />}
        </Field>
        <Field label="Cargo" required>
          <Select value={f.idcargo} onChange={set('idcargo')} vacio="Seleccione…"
            opciones={(cargos.data ?? []).map((c) => ({ value: c.idcargo, label: `${c.nombre} · ${c.area}${c.vacantes ? '' : ' (sin vacantes)'}` }))} />
        </Field>
        <Field label="Tipo de contrato" required>
          <Select value={f.tipo} onChange={set('tipo')} opciones={cat.data?.tiposContrato ?? ['FIJO', 'INDEFINIDO']} />
        </Field>
        <Field label="Jornada"><Select value={f.jornada} onChange={set('jornada')} opciones={cat.data?.jornadas ?? ['COMPLETA']} /></Field>
        <Field label={f.tipo === 'APRENDIZAJE' ? 'Cuota de sostenimiento' : f.tipo === 'PRACTICAS' ? 'Auxilio de práctica' : 'Salario mensual'} required>
          <Input type="number" min={0} value={f.salario} onChange={(e) => set('salario')(e.target.value)} />
          {cargo && (cargo.salariominimo || cargo.salariomaximo) && (
            <span style={{ fontSize: 11.5, color: '#64748b' }}>Escala: {cargo.salariominimo ? money(cargo.salariominimo) : '—'} a {cargo.salariomaximo ? money(cargo.salariomaximo) : '—'}</span>
          )}
        </Field>
        <Field label="Fecha de inicio" required><Input type="date" value={f.fechainicio} onChange={(e) => set('fechainicio')(e.target.value)} /></Field>
        {conFin && <Field label="Fecha de terminación" required><Input type="date" value={f.fechafin} min={f.fechainicio} onChange={(e) => set('fechafin')(e.target.value)} /></Field>}
        <Field label="Fin del período de prueba">
          <div style={{ display: 'flex', gap: 6 }}>
            <Input type="date" value={f.fechafinprueba} min={f.fechainicio} onChange={(e) => set('fechafinprueba')(e.target.value)} />
            <Btn small variant="ghost" icon="auto_fix_high" title="Sugerir el máximo legal" onClick={sugerirPrueba} />
          </div>
        </Field>
        <Field label="Ciudad donde labora">
          <Select value={f.idciudad} onChange={set('idciudad')} vacio="—" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} />
        </Field>
      </Grid>
      {f.tipo === 'OBRA_LABOR' && <Field label="Obra o labor contratada" required><Input value={f.descripcionobra} maxLength={300} onChange={(e) => set('descripcionobra')(e.target.value)} /></Field>}
      <div style={{ display: 'flex', gap: 18, margin: '8px 0' }}>
        <Check label="Salario integral (mín. 13 SMMLV)" checked={f.salariointegral} onChange={set('salariointegral')} />
        <Check label="Paga auxilio de transporte" checked={f.auxiliotransporte} onChange={set('auxiliotransporte')} />
      </div>
      {sinPlazas && (
        <Field label="Por qué se contrata por encima de las plazas" required>
          <TextoLargo value={f.justificacion} maxLength={500} onChange={(e) => set('justificacion')(e.target.value)} />
          <span style={{ fontSize: 11.5, color: '#b45309' }}>{cargo!.nombre} tiene {cargo!.ocupadas} de {cargo!.plazas} plaza(s) ocupada(s): otra persona debe aprobar el contrato.</span>
        </Field>
      )}
      <Field label="Observación"><TextoLargo value={f.observacion} maxLength={500} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      <p style={{ fontSize: 12, color: '#64748b' }}>
        Se valida: salario mínimo legal, salario integral ≥ 13 SMMLV, término fijo con el máximo de años configurado, aprendizaje ≤ 2 años y período de prueba ≤ 2 meses (o 1/5 del término).
      </p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 10 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="contract" disabled={crear.isPending || !listo} onClick={() => crear.mutate()}>{crear.isPending ? 'Creando…' : 'Crear contrato'}</Btn>
      </div>
    </Modal>
  );
}

type Accion = 'otrosi' | 'prorroga' | 'terminar' | 'anular';

/** Detalle del contrato con sus modificaciones y acciones (otrosí, prórroga, terminación, anulación). */
export function ContratoDetalleModal({ id, onClose, avisosIniciales }: { id: number; onClose: () => void; avisosIniciales?: string[] }) {
  const puede = usePuedeGestionar();
  const cargos = useCargos();
  const q = useQuery({ queryKey: ['gh', 'contrato', id], queryFn: () => gh.get<Contrato>(`/contratos/${id}`) });
  const [accion, setAccion] = useState<Accion | null>(null);
  const [avisos, setAvisos] = useState<string[] | undefined>(avisosIniciales);
  const [ok, setOk] = useState('');
  const [error, setError] = useState<unknown>(null);
  const generar = useGenerarDocumento(setError);
  const k = q.data;
  const fila = (l: string, v: ReactNode) => (
    <div><div style={{ fontSize: 11, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{l}</div><div style={{ fontSize: 13.5 }}>{v}</div></div>
  );
  return (
    <Modal titulo={k ? `Contrato ${k.numero} · ${k.empleado}` : 'Contrato'} onClose={onClose} ancho={900}>
      {ok && <Alerta msg={{ tipo: 'ok', texto: ok }} onClose={() => setOk('')} />}
      {!!error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} onClose={() => setError(null)} />}
      <Avisos avisos={avisos} />
      {!k ? <p>Cargando…</p> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 14 }}>
          {fila('Estado', <Estado v={k.estado} />)}
          {fila('Tipo', etiqueta(k.tipo))}
          {fila('Cargo', `${k.cargo} · ${k.area}`)}
          {fila('Jornada', etiqueta(k.jornada))}
          {fila('Salario', <>{money(k.salario)}{k.salariointegral && <Badge tone="blue">Integral</Badge>}</>)}
          {fila('Auxilio de transporte', k.auxiliotransporte ? 'Sí' : 'No')}
          {fila('Inicio', fd(k.fechainicio))}
          {fila('Terminación', k.fechafin ? `${fd(k.fechafin)}${k.fechafinoriginal && k.fechafinoriginal !== k.fechafin ? ` (pactada ${fd(k.fechafinoriginal)})` : ''}` : 'Indefinido')}
          {fila('Período de prueba', k.fechafinprueba ? `hasta ${fd(k.fechafinprueba)}` : '—')}
          {fila('Prórrogas', k.prorrogas ?? 0)}
          {fila('Ciudad', k.ciudad ?? '—')}
          {k.descripcionobra && fila('Obra o labor', k.descripcionobra)}
          {k.estado === 'TERMINADO' && fila('Retiro', `${fd(k.fechaterminacion)} · ${etiqueta(k.motivoterminacion)}`)}
          {k.observacionterminacion && fila('Observación del retiro', k.observacionterminacion)}
          {k.autorizacionterminacion && fila('Autorización', <>{k.autorizacionterminacion} <VerArchivo url={k.autorizacionurl} /></>)}
        </div>
        {k.observacion && <p style={{ fontSize: 12.5, color: '#475569' }}><b>Observación:</b> {k.observacion}</p>}
        <DocumentosDelContrato k={k} puede={puede} />
        <b style={{ fontSize: 13 }}>Otrosíes y prórrogas</b>
        <Tabla filas={k.modificaciones ?? []} clave={(m) => m.idmodificacion} vacio="Sin modificaciones"
          columnas={[
            { label: 'Tipo', render: (m) => <Badge tone={m.tipo === 'PRORROGA' ? 'blue' : 'amber'}>{etiqueta(m.tipo)}</Badge> },
            { label: 'Rige desde', render: (m) => fd(m.fechaefectiva) },
            { label: 'Descripción', render: (m) => m.descripcion },
            { label: 'Cambios', render: (m) => (
              <div style={{ fontSize: 12 }}>
                {Object.entries(m.cambios ?? {}).map(([c, v]) => (
                  <div key={c}><b>{CAMPOS_CAMBIO[c] ?? c}:</b> {valorCambio(c, v.antes, cargos.data ?? [])} → {valorCambio(c, v.despues, cargos.data ?? [])}</div>
                ))}
              </div>
            ) },
            { label: '', align: 'right', render: (m) => puede && m.tipo === 'OTROSI' && (
              <Btn small variant="ghost" icon="print" title="Imprimir el otrosí" disabled={generar.isPending}
                onClick={() => generar.mutate({ idcontrato: k.idcontrato, codigo: 'OTROSI', idmodificacion: m.idmodificacion })} />
            ) },
          ]} />
        {puede && k.estado === 'VIGENTE' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end', marginTop: 14 }}>
            <Btn variant="danger" icon="block" onClick={() => setAccion('anular')}>Anular</Btn>
            <Btn variant="secondary" icon="edit_note" onClick={() => setAccion('otrosi')}>Otrosí</Btn>
            {k.tipo === 'FIJO' && <Btn variant="secondary" icon="event_repeat" onClick={() => setAccion('prorroga')}>Prórroga</Btn>}
            <Btn icon="logout" onClick={() => setAccion('terminar')}>Terminar contrato</Btn>
          </div>
        )}
      </>}
      {k && accion && <AccionContrato k={k} accion={accion} onClose={() => setAccion(null)}
        onOk={(texto, av) => { setAccion(null); setOk(texto); setAvisos(av); }} />}
    </Modal>
  );
}

function AccionContrato({ k, accion, onClose, onOk }: { k: Contrato; accion: Accion; onClose: () => void; onOk: (t: string, avisos?: string[]) => void }) {
  const [aut, setAut] = useState(SIN_AUTORIZACION);
  const qc = useQueryClient();
  const cat = useCatalogos();
  const cargos = useCargos(true);
  const [f, setF] = useState<Record<string, any>>(() => ({
    fechaefectiva: hoyCO(), descripcion: '', salario: String(Number(k.salario)), idcargo: String(k.idcargo), jornada: k.jornada,
    salariointegral: k.salariointegral, auxiliotransporte: k.auxiliotransporte,
    fechafin: k.fechafin && k.fechafinoriginal ? sumarDiasISO(k.fechafin, diasEntre(k.fechainicio, k.fechafinoriginal)) : '',
    fechaterminacion: k.fechafin && k.fechafin <= hoyCO() ? k.fechafin : hoyCO(), motivo: k.fechafin && k.fechafin <= hoyCO() ? 'VENCIMIENTO' : 'RENUNCIA',
    observacion: '',
  }));
  const set = (c: string) => (v: unknown) => setF((x) => ({ ...x, [c]: v }));
  const { requisitos, completo } = useRequisitosTerminacion(accion === 'terminar' ? k.idcontrato : null, f.motivo, f.fechaterminacion, aut);
  const m = useMutation({
    mutationFn: async (): Promise<ContratoOSolicitud> => {
      if (accion === 'otrosi') {
        const body: Record<string, unknown> = { fechaefectiva: f.fechaefectiva, descripcion: f.descripcion };
        if (Number(f.salario) !== Number(k.salario)) body.salario = Number(f.salario);
        if (Number(f.idcargo) !== k.idcargo) body.idcargo = Number(f.idcargo);
        if (f.jornada !== k.jornada) body.jornada = f.jornada;
        if (f.salariointegral !== k.salariointegral) body.salariointegral = f.salariointegral;
        if (f.auxiliotransporte !== k.auxiliotransporte) body.auxiliotransporte = f.auxiliotransporte;
        return gh.post(`/contratos/${k.idcontrato}/otrosi`, body);
      }
      if (accion === 'prorroga') return gh.post(`/contratos/${k.idcontrato}/prorroga`, { fechafin: f.fechafin, descripcion: f.descripcion || undefined });
      if (accion === 'terminar') return gh.post(`/contratos/${k.idcontrato}/terminar`, { fechaterminacion: f.fechaterminacion, motivo: f.motivo, observacion: f.observacion || undefined, ...(requisitos?.requiereAutorizacion ? aut : {}) });
      return gh.patch(`/contratos/${k.idcontrato}/anular`, { motivo: f.observacion });
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh'] });
      onOk(r?.pendiente ? POR_APROBAR : { otrosi: 'Otrosí registrado', prorroga: 'Prórroga registrada', terminar: 'Contrato terminado', anular: 'Contrato anulado' }[accion], r?.avisos);
    },
  });
  const titulo = { otrosi: 'Registrar otrosí', prorroga: 'Prorrogar contrato', terminar: 'Terminar contrato', anular: 'Anular contrato' }[accion];
  const valido = accion === 'otrosi' ? f.fechaefectiva && f.descripcion
    : accion === 'prorroga' ? f.fechafin && k.fechafin && f.fechafin > k.fechafin
      : accion === 'terminar' ? f.fechaterminacion && f.motivo && (!['OTRO', 'JUSTA_CAUSA'].includes(f.motivo) || f.observacion) && completo
        : f.observacion;
  return (
    <Modal titulo={`${titulo} ${k.numero}`} onClose={onClose} ancho={640}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      {accion === 'otrosi' && <>
        <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Cambie solo lo que modifica el otrosí. Un cambio de salario, o a un cargo sin plazas libres, queda pendiente hasta que otra persona lo apruebe; los demás se aplican al guardar.</p>
        <Grid cols={2}>
          <Field label="Rige desde" required><Input type="date" value={f.fechaefectiva} min={k.fechainicio} max={k.fechafin ?? undefined} onChange={(e) => set('fechaefectiva')(e.target.value)} /></Field>
          <Field label="Salario"><Input type="number" min={0} value={f.salario} onChange={(e) => set('salario')(e.target.value)} /></Field>
          <Field label="Cargo">
            <Select value={f.idcargo} onChange={set('idcargo')} opciones={(cargos.data ?? []).map((c) => ({ value: c.idcargo, label: `${c.nombre} · ${c.area}` }))} />
          </Field>
          <Field label="Jornada"><Select value={f.jornada} onChange={set('jornada')} opciones={cat.data?.jornadas ?? [k.jornada]} /></Field>
        </Grid>
        <div style={{ display: 'flex', gap: 18, margin: '8px 0' }}>
          <Check label="Salario integral" checked={f.salariointegral} onChange={set('salariointegral')} />
          <Check label="Auxilio de transporte" checked={f.auxiliotransporte} onChange={set('auxiliotransporte')} />
        </div>
        <Field label="Descripción del otrosí" required><TextoLargo value={f.descripcion} maxLength={500} onChange={(e) => set('descripcion')(e.target.value)} /></Field>
      </>}
      {accion === 'prorroga' && <>
        <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
          Termina hoy el {fd(k.fechafin)}. Prórrogas registradas: {k.prorrogas ?? 0}. Si el término inicial es menor a un año, las tres primeras prórrogas
          deben ser iguales o menores al período inicial y después mínimo de un año (CST art. 46).
        </p>
        <Grid cols={2}>
          <Field label="Nueva fecha de terminación" required><Input type="date" value={f.fechafin} min={k.fechafin ? sumarDiasISO(k.fechafin, 1) : undefined} onChange={(e) => set('fechafin')(e.target.value)} /></Field>
          <Field label="Descripción"><Input value={f.descripcion} maxLength={500} placeholder="Opcional" onChange={(e) => set('descripcion')(e.target.value)} /></Field>
        </Grid>
      </>}
      {accion === 'terminar' && <>
        <Grid cols={2}>
          <Field label="Fecha de terminación" required><Input type="date" value={f.fechaterminacion} min={k.fechainicio} onChange={(e) => set('fechaterminacion')(e.target.value)} /></Field>
          <Field label="Motivo" required><Select value={f.motivo} onChange={set('motivo')} opciones={cat.data?.motivosTerminacion ?? ['RENUNCIA']} /></Field>
        </Grid>
        <RequisitosTerminacionView r={requisitos} motivo={f.motivo} valor={aut} onChange={setAut} idempleado={k.idempleado} />
        <Field label="Observación" required={['OTRO', 'JUSTA_CAUSA'].includes(f.motivo)}><TextoLargo value={f.observacion} maxLength={500} onChange={(e) => set('observacion')(e.target.value)} /></Field>
        <p style={{ fontSize: 12.5, color: '#64748b' }}>Las solicitudes de ausencia pendientes posteriores se rechazan. Después liquide el contrato en Nómina.</p>
      </>}
      {accion === 'anular' && <>
        <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Use anular solo para un contrato creado por error (sin ausencias ni modificaciones). Si el empleado trabajó, termínelo.</p>
        <Field label="Motivo de la anulación" required><TextoLargo value={f.observacion} maxLength={300} onChange={(e) => set('observacion')(e.target.value)} /></Field>
      </>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant={accion === 'anular' ? 'danger' : 'primary'} icon="check" disabled={m.isPending || !valido} onClick={() => m.mutate()}>{m.isPending ? 'Guardando…' : titulo}</Btn>
      </div>
    </Modal>
  );
}
