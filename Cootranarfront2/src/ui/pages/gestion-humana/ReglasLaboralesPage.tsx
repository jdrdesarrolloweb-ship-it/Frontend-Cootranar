import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh, type ParametroGh, type ReglaLaboral } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Check, Encabezado, Field, Grid, Input, Modal, Select, Tabla, errorMsg, fd, hoyCO,
  useCatalogos, useMensaje, usePuedeGestionar,
} from './ghUi';

const valorRegla = (r: { valor: number; unidad: string }) => {
  const n = Number(r.valor).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  return r.unidad === 'hora' ? `${n}:00` : r.unidad === '%' ? `${n} %` : `${n} h`;
};
const UNIDAD: Record<string, string> = { h: 'horas', '%': 'porcentaje', hora: 'hora del día, 0 a 23' };
const ESTADO_REGLA = { VIGENTE: ['Vigente', 'green'], FUTURA: ['Futura', 'blue'], ANTERIOR: ['Anterior', 'gray'] } as const;
const OPCIONES: Record<string, { value: string; label: string }[]> = {
  PESV_CONTROL_DESPACHO: [
    { value: 'NO', label: 'No revisar' }, { value: 'AVISO', label: 'Avisar y dejar programar' }, { value: 'BLOQUEO', label: 'No dejar programar' },
  ],
  PESV_CAPACITACION_BLOQUEA: [{ value: 'false', label: 'Solo alerta' }, { value: 'true', label: 'Inhabilita al conductor' }],
  PRORROGA_AUTOMATICA: [{ value: 'true', label: 'Registrar sola' }, { value: 'false', label: 'Registrar a mano' }],
  INGRESO_BLOQUEA_TURNO: [{ value: 'true', label: 'No dejar asignar' }, { value: 'false', label: 'Dejar asignar' }],
  TURNOS_LIMITES_BLOQUEAN: [{ value: 'true', label: 'No dejar programar' }, { value: 'false', label: 'Solo avisar' }],
  TURNOS_NOMINA_SOLO_APROBADAS: [{ value: 'true', label: 'Solo horas aprobadas' }, { value: 'false', label: 'Todas las horas' }],
};

/** Reglas laborales con fecha de vigencia y parámetros de política interna. */
export const ReglasLaboralesPage = () => {
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [anteriores, setAnteriores] = useState(false);
  const [regla, setRegla] = useState<ReglaLaboral | 'nueva' | null>(null);
  const [parametro, setParametro] = useState<ParametroGh | null>(null);
  const reglas = useQuery({ queryKey: ['gh', 'reglas'], queryFn: () => gh.get<ReglaLaboral[]>('/reglas-laborales') });
  const parametros = useQuery({ queryKey: ['gh', 'parametros'], queryFn: () => gh.get<ParametroGh[]>('/parametros') });
  const filas = (reglas.data ?? []).filter((r) => anteriores || r.estado !== 'ANTERIOR');
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const festivos = useQuery({ queryKey: ['gh', 'festivos', anio], queryFn: () => gh.get<{ anio: number; festivos: { fecha: string; dia: string }[] }>('/turnos/festivos', { anio }) });
  const error = reglas.error ?? parametros.error;
  return (
    <Layout>
      <Encabezado icono="rule" titulo="Reglas laborales" subtitulo="Jornada, horario nocturno y recargos: cada turno se liquida con la regla vigente en su fecha">
        {puede && <Btn icon="add" onClick={() => setRegla('nueva')}>Nueva regla</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      <Card>
        <CardHeader icon="schedule" title="Jornada y recargos">
          <Check label="Ver anteriores" checked={anteriores} onChange={setAnteriores} />
        </CardHeader>
        <Tabla cargando={reglas.isLoading} filas={filas} clave={(r) => r.idregla} onFila={puede ? setRegla : undefined} vacio="Sin reglas registradas"
          columnas={[
            { label: 'Regla', render: (r) => <b>{r.nombre}</b> },
            { label: 'Valor', align: 'right', render: (r) => valorRegla(r) },
            { label: 'Rige desde', render: (r) => fd(r.vigentedesde) },
            { label: 'Fuente', render: (r) => <>{r.fuente}{r.validar && <> <Badge tone="amber">Validar con el abogado laboral</Badge></>}</> },
            { label: 'Estado', render: (r) => <Badge tone={ESTADO_REGLA[r.estado][1]}>{ESTADO_REGLA[r.estado][0]}</Badge> },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="tune" title="Política interna" />
        <Tabla cargando={parametros.isLoading} clave={(p) => p.clave} onFila={puede ? setParametro : undefined}
          filas={[...(parametros.data ?? [])].sort((a, b) => Number(b.clave === 'PESV_CONTROL_DESPACHO') - Number(a.clave === 'PESV_CONTROL_DESPACHO'))}
          columnas={[
            { label: 'Parámetro', render: (p) => p.descripcion },
            { label: 'Valor', align: 'right', render: (p) => <b>{OPCIONES[p.clave]?.find((o) => o.value === p.valor)?.label ?? p.valor}</b> },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="event" title={`Festivos ${anio}`}>
          <Btn small variant="ghost" icon="chevron_left" onClick={() => setAnio(anio - 1)}>{anio - 1}</Btn>
          <Btn small variant="ghost" icon="chevron_right" onClick={() => setAnio(anio + 1)}>{anio + 1}</Btn>
        </CardHeader>
        <Tabla cargando={festivos.isLoading} filas={festivos.data?.festivos ?? []} clave={(x) => x.fecha} vacio="Sin festivos"
          columnas={[
            { label: 'Fecha', render: (x) => <b>{fd(x.fecha)}</b> },
            { label: 'Día', render: (x) => x.dia },
          ]} />
        <p style={{ fontSize: 12, color: '#64748b', margin: '10px 0 0' }}>Festivos de Colombia (Ley 51 de 1983, con traslado al lunes). Las horas trabajadas en estas fechas se liquidan con recargo dominical y festivo.</p>
      </Card>
      {regla && <ReglaModal regla={regla === 'nueva' ? null : regla} onClose={() => setRegla(null)} onOk={(t) => { setRegla(null); m.ok(t); }} />}
      {parametro && <ParametroModal p={parametro} onClose={() => setParametro(null)} onOk={() => { setParametro(null); m.ok('Parámetro actualizado'); }} />}
    </Layout>
  );
};

function ReglaModal({ regla, onClose, onOk }: { regla: ReglaLaboral | null; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const codigos = useCatalogos().data?.codigosRegla ?? [];
  const [f, setF] = useState({
    codigo: regla?.codigo ?? '', valor: regla ? String(regla.valor) : '', vigentedesde: regla?.vigentedesde ?? '', fuente: regla?.fuente ?? '', validar: regla?.validar ?? true,
  });
  const refrescar = () => qc.invalidateQueries({ queryKey: ['gh'] });
  const guardar = useMutation({
    mutationFn: () => {
      const body = { ...f, valor: Number(f.valor) };
      return regla ? gh.put(`/reglas-laborales/${regla.idregla}`, body) : gh.post('/reglas-laborales', body);
    },
    onSuccess: () => { refrescar(); onOk('Regla guardada'); },
  });
  const eliminar = useMutation({ mutationFn: () => gh.del(`/reglas-laborales/${regla!.idregla}`), onSuccess: () => { refrescar(); onOk('Regla eliminada'); } });
  const error = guardar.error ?? eliminar.error;
  const unidad = UNIDAD[codigos.find((c) => c.codigo === f.codigo)?.unidad ?? regla?.unidad ?? ''];
  return (
    <Modal titulo={regla ? regla.nombre : 'Nueva regla laboral'} onClose={onClose} ancho={600}>
      {error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
        {regla ? 'Corrija aquí solo un valor mal digitado. Si la ley cambió, cree una regla nueva con su fecha de inicio.' : 'La regla anterior sigue rigiendo hasta el día antes de la nueva fecha.'}
      </p>
      <Grid cols={2}>
        <Field label="Regla" required>
          {regla ? <Input value={regla.nombre} disabled />
            : <Select value={f.codigo} vacio="Seleccione…" onChange={(v) => setF({ ...f, codigo: v })} opciones={codigos.map((c) => ({ value: c.codigo, label: c.nombre }))} />}
        </Field>
        <Field label={`Valor${unidad ? ` (${unidad})` : ''}`} required><Input type="number" min={0} step="any" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></Field>
        <Field label="Rige desde" required><Input type="date" value={f.vigentedesde} disabled={!!regla} onChange={(e) => setF({ ...f, vigentedesde: e.target.value })} /></Field>
        <Field label="Fuente (ley o política)" required><Input value={f.fuente} maxLength={200} onChange={(e) => setF({ ...f, fuente: e.target.value })} /></Field>
      </Grid>
      <div style={{ margin: '10px 0' }}><Check label="Pendiente de validar con el abogado laboral" checked={f.validar} onChange={(v) => setF({ ...f, validar: v })} /></div>
      {regla && regla.estado !== 'FUTURA' && <p style={{ fontSize: 12, color: '#b45309' }}>Esta regla ya rige: el cambio solo llega a las nóminas en borrador cuando se vuelvan a importar los turnos.</p>}
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 14 }}>
        <div>
          {regla && regla.vigentedesde > hoyCO() && (
            <Btn variant="danger" icon="delete" disabled={eliminar.isPending} onClick={() => { if (window.confirm('¿Eliminar esta regla futura?')) eliminar.mutate(); }}>Eliminar</Btn>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn icon="save" disabled={guardar.isPending || !f.codigo || f.valor === '' || !f.vigentedesde || !f.fuente.trim()} onClick={() => guardar.mutate()}>Guardar</Btn>
        </div>
      </div>
    </Modal>
  );
}

function ParametroModal({ p, onClose, onOk }: { p: ParametroGh; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [valor, setValor] = useState(p.valor);
  const guardar = useMutation({
    mutationFn: () => gh.put(`/parametros/${p.clave}`, { valor }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(); },
  });
  const opciones = OPCIONES[p.clave];
  return (
    <Modal titulo="Cambiar parámetro" onClose={onClose} ancho={520}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <p style={{ fontSize: 13, color: '#334155', marginTop: 0 }}>{p.descripcion}</p>
      <Field label="Valor" required>
        {opciones ? <Select value={valor} onChange={setValor} opciones={opciones} /> : <Input value={valor} maxLength={100} onChange={(e) => setValor(e.target.value)} />}
      </Field>
      {p.clave === 'PESV_CONTROL_DESPACHO' && valor === 'BLOQUEO' && (
        <p style={{ fontSize: 12.5, color: '#b45309' }}>
          No se podrán programar viajes ni despachos de encomiendas sin un conductor apto. Revise antes en PESV cuántos conductores están inhabilitados.
        </p>
      )}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !valor.trim() || valor === p.valor} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
