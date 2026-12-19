/* eslint-disable react-refresh/only-export-components */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type ProteccionActiva, type ProteccionRegistrada, type RequisitosTerminacion } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, Grid, Input, Modal, Select, SubirArchivo, Tabla, TextoLargo, VerArchivo, errorMsg, fd, hoyCO, pedirMotivo, useCatalogos,
} from './ghUi';

const AVISO = { background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '10px 14px', margin: '10px 0', fontSize: 13, color: '#92400e' } as const;

/** Protecciones de un empleado: las detecta el sistema (licencias, incapacidades…) o las registra Gestión Humana. */
export function ProteccionesEmpleado({ idempleado }: { idempleado: number }) {
  const qc = useQueryClient();
  const [nueva, setNueva] = useState(false);
  const q = useQuery({
    queryKey: ['gh', 'protecciones', idempleado],
    queryFn: () => gh.get<{ activas: ProteccionActiva[]; registradas: ProteccionRegistrada[] }>('/protecciones', { idempleado }),
  });
  const levantar = useMutation({
    mutationFn: (x: { id: number; motivo: string }) => gh.patch(`/protecciones/${x.id}/levantar`, { motivo: x.motivo }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gh', 'protecciones'] }),
  });
  const error = q.error ?? levantar.error;
  const pedirLevantar = (id: number) => {
    const motivo = pedirMotivo('levantar la protección');
    if (motivo) levantar.mutate({ id, motivo });
  };
  return (
    <Card>
      <CardHeader icon="shield_person" title="Estabilidad laboral reforzada">
        <Btn small icon="add" onClick={() => setNueva(true)}>Registrar</Btn>
      </CardHeader>
      {error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      {(q.data?.activas ?? []).filter((p) => p.origen === 'SISTEMA').map((p) => (
        <div key={`${p.tipo}-${p.detalle}`} style={{ ...AVISO, margin: 12 }}>
          <b>{p.nombre}:</b> {p.detalle}{p.hasta ? ` (hasta el ${fd(p.hasta)})` : ''}. Para terminar el contrato: {p.requisito.toLowerCase()}.
        </div>
      ))}
      <Tabla cargando={q.isLoading} filas={q.data?.registradas ?? []} clave={(p) => p.idproteccion} vacio="Sin protecciones registradas"
        columnas={[
          { label: 'Tipo', render: (p) => <b>{p.nombre}</b> },
          { label: 'Fundamento', render: (p) => p.fundamento },
          { label: 'Vigencia', render: (p) => `${fd(p.fechainicio)} a ${p.fechafin ? fd(p.fechafin) : 'indefinida'}` },
          { label: 'Soporte', render: (p) => <VerArchivo url={p.soporteurl} /> },
          {
            label: 'Estado', render: (p) => {
              if (p.levantada) return <span title={p.motivolevantamiento ?? ''}><Badge tone="gray">Levantada</Badge></span>;
              if (p.fechafin && p.fechafin < hoyCO()) return <Badge tone="gray">Terminada</Badge>;
              return <><Badge tone="amber">Vigente</Badge> <Btn small variant="ghost" onClick={() => pedirLevantar(p.idproteccion)}>Levantar</Btn></>;
            },
          },
        ]} />
      {nueva && <NuevaProteccion idempleado={idempleado} onClose={() => setNueva(false)} />}
    </Card>
  );
}

function NuevaProteccion({ idempleado, onClose }: { idempleado: number; onClose: () => void }) {
  const qc = useQueryClient();
  const tipos = useCatalogos().data?.tiposProteccion ?? [];
  const [f, setF] = useState({ tipo: '', fechainicio: hoyCO(), fechafin: '', fundamento: '', soporteurl: null as string | null });
  const guardar = useMutation({
    mutationFn: () => gh.post('/protecciones', { ...f, idempleado, fechafin: f.fechafin || null }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'protecciones'] }); onClose(); },
  });
  return (
    <Modal titulo="Registrar estabilidad reforzada" onClose={onClose} ancho={600}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <Grid cols={2}>
        <Field label="Tipo" required><Select value={f.tipo} vacio="Seleccione…" onChange={(v) => setF({ ...f, tipo: v })} opciones={tipos.map((t) => ({ value: t.codigo, label: t.nombre }))} /></Field>
        <Field label="Desde" required><Input type="date" value={f.fechainicio} onChange={(e) => setF({ ...f, fechainicio: e.target.value })} /></Field>
        <Field label="Hasta"><Input type="date" min={f.fechainicio} value={f.fechafin} onChange={(e) => setF({ ...f, fechafin: e.target.value })} /></Field>
        <Field label="Soporte"><SubirArchivo value={f.soporteurl} onChange={(v) => setF({ ...f, soporteurl: v })} idempleado={idempleado} /></Field>
      </Grid>
      <Field label="Fundamento" required style={{ marginTop: 10 }}><TextoLargo maxLength={500} value={f.fundamento} onChange={(e) => setF({ ...f, fundamento: e.target.value })} /></Field>
      <p style={{ fontSize: 12, color: '#64748b' }}>No escriba diagnósticos: indique la restricción o el documento que la soporta. Sin fecha final, rige hasta que se levante.</p>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !f.tipo || !f.fechainicio || !f.fundamento.trim()} onClick={() => guardar.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

export interface AutorizacionTerminacion { autorizacionterminacion: string; autorizacionurl: string | null }
export const SIN_AUTORIZACION: AutorizacionTerminacion = { autorizacionterminacion: '', autorizacionurl: null };

/** Consulta qué exige la terminación del contrato (fueros y debido proceso) e indica si ya se puede. */
export function useRequisitosTerminacion(idcontrato: number | null | undefined, motivo: string, fecha: string, a: AutorizacionTerminacion) {
  const q = useQuery({
    queryKey: ['gh', 'requisitos-terminacion', idcontrato, motivo, fecha], enabled: !!idcontrato && !!motivo && !!fecha,
    queryFn: () => gh.get<RequisitosTerminacion>(`/contratos/${idcontrato}/requisitos-terminacion`, { motivo, fecha }),
  });
  const r = q.data;
  const autorizado = !r?.requiereAutorizacion || (!!a.autorizacionterminacion.trim() && !!a.autorizacionurl);
  const conProceso = motivo !== 'JUSTA_CAUSA' || !r || !!r.proceso;
  return { requisitos: r, completo: !q.isLoading && autorizado && conProceso };
}

export function RequisitosTerminacionView({ r, motivo, valor, onChange, idempleado }: {
  r: RequisitosTerminacion | undefined; motivo: string; valor: AutorizacionTerminacion; onChange: (v: AutorizacionTerminacion) => void; idempleado?: number;
}) {
  if (!r) return null;
  return (
    <>
      {motivo === 'JUSTA_CAUSA' && (r.proceso
        ? <p style={{ fontSize: 13, color: '#15803d' }}>Proceso disciplinario {r.proceso.numero} con decisión de terminación en firme.</p>
        : (
          <div style={AVISO}>
            <b>No se puede terminar todavía.</b> La justa causa exige un proceso disciplinario con decisión de terminación en firme. Ábralo en Disciplinario.
          </div>
        ))}
      {r.protecciones.length > 0 && (
        <div style={AVISO}>
          <b>Tiene estabilidad laboral reforzada</b>
          <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
            {r.protecciones.map((p) => <li key={`${p.tipo}-${p.detalle}`}>{p.nombre}: {p.detalle}. Requiere: {p.requisito.toLowerCase()}.</li>)}
          </ul>
          {!r.requiereAutorizacion && <div style={{ marginTop: 6 }}>Deje constancia de que la decisión es libre y voluntaria.</div>}
        </div>
      )}
      {r.requiereAutorizacion && (
        <Grid cols={2} style={{ marginBottom: 10 }}>
          <Field label="Autorización o concepto jurídico" required>
            <Input value={valor.autorizacionterminacion} maxLength={300} placeholder="Entidad, número y fecha" onChange={(e) => onChange({ ...valor, autorizacionterminacion: e.target.value })} />
          </Field>
          <Field label="Documento" required>
            <SubirArchivo value={valor.autorizacionurl} idempleado={idempleado} etiquetaBtn="Adjuntar autorización" onChange={(v) => onChange({ ...valor, autorizacionurl: v })} />
          </Field>
        </Grid>
      )}
    </>
  );
}
