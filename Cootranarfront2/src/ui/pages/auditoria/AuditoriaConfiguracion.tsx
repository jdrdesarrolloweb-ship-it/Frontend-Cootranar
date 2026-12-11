import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { auditoriaApi, type ConfiguracionAuditoria } from '../../../infrastructure/services/auditoriaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Field, Grid, Input, Select, StatCard, Tabla, errorMsg, fhs, pedirMotivo, useMensaje,
} from './audUi';

type Tabla = ConfiguracionAuditoria['tablas'][number];
const PARAMS = [
  { clave: 'DIAS_RETENCION', label: 'Días de retención', ayuda: 'Lo más antiguo se borra al depurar (mínimo 30).' },
  { clave: 'ESQUEMAS', label: 'Esquemas auditados', ayuda: 'Separados por coma.' },
  { clave: 'COLUMNAS_IGNORADAS', label: 'Columnas ignoradas', ayuda: 'Un cambio solo en estas columnas no se registra.' },
  { clave: 'COLUMNAS_SENSIBLES', label: 'Columnas protegidas (expresión regular)', ayuda: 'Su valor se guarda como *** (contraseñas, tokens…).' },
] as const;

/** Volumen, parámetros y tablas auditadas. Solo el administrador cambia la configuración. */
export function ConfiguracionTab({ admin }: { admin: boolean }) {
  const m = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['auditoria', 'configuracion'], queryFn: auditoriaApi.configuracion });
  const c = q.data;
  const [editados, setEditados] = useState<Record<string, string>>({});
  const [buscar, setBuscar] = useState('');
  const [estado, setEstado] = useState('');
  const guardados = useMemo(() => Object.fromEntries((c?.parametros ?? []).map((p) => [p.clave, p.valor])), [c]);
  const params: Record<string, string> = { ...guardados, ...editados };
  const refrescar = () => qc.invalidateQueries({ queryKey: ['auditoria'] });

  const guardarParams = useMutation({
    mutationFn: () => {
      const cambios = Object.fromEntries(Object.entries(editados).filter(([k, v]) => v !== guardados[k]));
      if (!Object.keys(cambios).length) throw new Error('No hay cambios para guardar');
      return auditoriaApi.guardarParametros(cambios);
    },
    onSuccess: () => { m.ok('Parámetros guardados y triggers reinstalados'); setEditados({}); refrescar(); },
    onError: (e) => m.err(e),
  });
  const tabla = useMutation({
    mutationFn: (d: { t: Tabla; activo: boolean; motivo?: string }) => auditoriaApi.guardarTabla({ esquema: d.t.esquema, tabla: d.t.tabla, activo: d.activo, motivo: d.motivo }),
    onSuccess: (_r, d) => { m.ok(d.activo ? `Se audita ${d.t.esquema}.${d.t.tabla}` : `${d.t.esquema}.${d.t.tabla} quedó excluida`); refrescar(); },
    onError: (e) => m.err(e),
  });
  const reinstalar = useMutation({
    mutationFn: auditoriaApi.reinstalar,
    onSuccess: (r) => { m.ok(`Triggers reinstalados: ${r.map((x) => `${x.tablas} ${x.accion.toLowerCase()}s`).join(', ')}`); refrescar(); },
    onError: (e) => m.err(e),
  });
  const depurar = useMutation({
    mutationFn: () => auditoriaApi.depurar(),
    onSuccess: (r) => { m.ok(`Depuración: ${r.cambios} cambio(s) y ${r.eventos} evento(s) anteriores al ${fhs(r.antesde).slice(0, 10)}`); refrescar(); },
    onError: (e) => m.err(e),
  });

  const cambiarTabla = (t: Tabla) => {
    if (t.activo) {
      const motivo = pedirMotivo(`excluir ${t.esquema}.${t.tabla} de la auditoría`);
      if (motivo) tabla.mutate({ t, activo: false, motivo });
    } else tabla.mutate({ t, activo: true });
  };
  const tablas = useMemo(() => (c?.tablas ?? []).filter((t) =>
    (!buscar || `${t.esquema}.${t.tabla}`.toLowerCase().includes(buscar.toLowerCase()))
    && (!estado || (estado === 'AUDITADA' ? t.activo : !t.activo))), [c, buscar, estado]);
  const retencion = c?.parametros.find((p) => p.clave === 'DIAS_RETENCION')?.valor ?? '—';
  const sinTrigger = (c?.tablas ?? []).filter((t) => t.activo && !t.trigger).length;

  if (q.error) return <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />;
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {c && (
        <Grid cols={4} style={{ marginBottom: 20 }}>
          <StatCard icon="manage_history" label="Cambios guardados" valor={c.volumen.cambios.toLocaleString('es-CO')} detalle={c.volumen.primercambio ? `Desde ${fhs(c.volumen.primercambio).slice(0, 10)}` : undefined} />
          <StatCard icon="login" label="Eventos de acceso" valor={c.volumen.eventos.toLocaleString('es-CO')} />
          <StatCard icon="storage" label="Espacio usado" valor={c.volumen.tamano} />
          <StatCard icon="table_chart" label="Tablas auditadas" valor={`${c.tablas.filter((t) => t.activo).length} / ${c.tablas.length}`}
            detalle={sinTrigger ? `${sinTrigger} sin trigger: reinstale` : 'Todas con trigger'} tone={sinTrigger ? '#b45309' : undefined} />
        </Grid>
      )}

      <Card>
        <CardHeader icon="tune" title="Parámetros">
          {admin && <Btn icon="save" onClick={() => guardarParams.mutate()} disabled={guardarParams.isPending || !c}>Guardar</Btn>}
        </CardHeader>
        <div style={{ padding: 16 }}>
          <Grid cols={2}>
            {PARAMS.map((p) => (
              <Field key={p.clave} label={p.label}>
                <Input value={params[p.clave] ?? ''} onChange={(e) => setEditados((x) => ({ ...x, [p.clave]: e.target.value }))} disabled={!admin}
                  type={p.clave === 'DIAS_RETENCION' ? 'number' : 'text'} min={p.clave === 'DIAS_RETENCION' ? 30 : undefined} />
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>{p.ayuda}</span>
              </Field>
            ))}
          </Grid>
        </div>
      </Card>

      <Card>
        <CardHeader icon="table_chart" title="Tablas">
          <Input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar tabla…" style={{ width: 200 }} aria-label="Buscar tabla" />
          <div style={{ width: 150 }}>
            <Select value={estado} onChange={setEstado} vacio="Todas" opciones={[{ value: 'AUDITADA', label: 'Auditadas' }, { value: 'EXCLUIDA', label: 'Excluidas' }]} />
          </div>
          {admin && <Btn variant="secondary" icon="build" onClick={() => reinstalar.mutate()} disabled={reinstalar.isPending}
            title="Vuelve a crear los triggers (después de crear tablas nuevas o cambiar columnas)">Reinstalar triggers</Btn>}
        </CardHeader>
        <Tabla<Tabla>
          cargando={q.isLoading} filas={tablas} clave={(t) => `${t.esquema}.${t.tabla}`} vacio="Sin tablas"
          columnas={[
            { label: 'Tabla', render: (t) => <div><b>{t.tabla}</b><div style={{ fontSize: 11.5, color: '#94a3b8' }}>{t.esquema}</div></div> },
            {
              label: 'Estado', render: (t) => !t.activo ? <Badge tone="gray">Excluida</Badge>
                : t.trigger ? <Badge tone="green">Auditada</Badge> : <Badge tone="amber">Sin trigger</Badge>,
            },
            { label: 'Motivo de exclusión', render: (t) => <span style={{ fontSize: 12, color: '#475569' }}>{t.motivo ?? '—'}</span> },
            { label: 'Instalada', render: (t) => (t.fechainstalacion ? fhs(t.fechainstalacion).slice(0, 16) : '—') },
            ...(admin ? [{
              label: '', align: 'right' as const, render: (t: Tabla) => (
                <Btn small variant={t.activo ? 'danger' : 'secondary'} icon={t.activo ? 'visibility_off' : 'visibility'} disabled={tabla.isPending}
                  onClick={() => cambiarTabla(t)}>{t.activo ? 'Excluir' : 'Auditar'}</Btn>
              ),
            }] : []),
          ]}
        />
      </Card>

      {admin && (
        <Card>
          <CardHeader icon="auto_delete" title="Depuración" />
          <div style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: '#475569', maxWidth: 640 }}>
              Borra los cambios y eventos con más de <b>{retencion} días</b> (valor guardado). Los registros de auditoría no se pueden modificar ni borrar
              de otra forma, y la depuración misma queda registrada.
            </span>
            <Btn variant="danger" icon="delete_sweep" disabled={depurar.isPending}
              onClick={() => { if (window.confirm(`¿Borrar definitivamente la auditoría con más de ${retencion} días?`)) depurar.mutate(); }}>
              Depurar ahora
            </Btn>
          </div>
        </Card>
      )}
    </>
  );
}
