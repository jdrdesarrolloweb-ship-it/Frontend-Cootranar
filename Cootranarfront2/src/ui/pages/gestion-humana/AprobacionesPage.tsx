import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type SolicitudCambio } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { useAuth } from '../../hooks/useAuth';
import { Alerta, Avisos, Badge, Btn, Card, Encabezado, Estado, Select, Tabla, VerArchivo, errorMsg, etiqueta, fh, pedirMotivo, useMensaje } from './ghUi';

/** Cambios que necesitan una segunda persona: salario, cuenta de pago, contratos sobre las plazas y datos que pide el trabajador. */
export const AprobacionesPage = () => {
  const qc = useQueryClient();
  const nav = useNavigate();
  const { user } = useAuth();
  const m = useMensaje();
  const [estado, setEstado] = useState('PENDIENTE');
  const [avisos, setAvisos] = useState<string[]>([]);
  const q = useQuery({ queryKey: ['gh', 'solicitudes', estado], queryFn: () => gh.get<SolicitudCambio[]>('/solicitudes', { estado }) });
  const yo = Number(user?.idusuario);

  const aprobar = useMutation({
    mutationFn: (s: SolicitudCambio) => gh.patch<{ avisos: string[] }>(`/solicitudes/${s.idsolicitud}/aprobar`),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh'] }); setAvisos(r.avisos); m.ok('Solicitud aprobada: el cambio ya quedó aplicado'); },
    onError: (e) => m.err(e),
  });
  const rechazar = useMutation({
    mutationFn: ({ s, respuesta }: { s: SolicitudCambio; respuesta: string }) => gh.patch(`/solicitudes/${s.idsolicitud}/rechazar`, { respuesta }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); m.ok('Solicitud cerrada sin aplicar el cambio'); },
    onError: (e) => m.err(e),
  });
  const ocupado = aprobar.isPending || rechazar.isPending;

  return (
    <Layout>
      <Encabezado icono="fact_check" titulo="Aprobaciones" subtitulo="Cambios que debe revisar una persona distinta a quien los pidió">
        <div style={{ width: 190 }}>
          <Select value={estado} onChange={setEstado} vacio="Todas" opciones={['PENDIENTE', 'APROBADA', 'RECHAZADA', 'ANULADA']} />
        </div>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Avisos avisos={avisos} />
      <Card>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(s) => s.idsolicitud}
          vacio={estado === 'PENDIENTE' ? 'No hay solicitudes pendientes' : 'Sin solicitudes'}
          columnas={[
            { label: 'Qué cambia', render: (s) => (
              <>
                <Badge tone="blue">{etiqueta(s.tipo)}</Badge>
                <div style={{ marginTop: 4, maxWidth: 420 }}>{s.resumen}</div>
                {s.motivo && <div style={{ fontSize: 12, color: '#64748b' }}>Motivo: {s.motivo}</div>}
              </>
            ) },
            { label: 'Persona', render: (s) => (
              <button type="button" onClick={() => nav(`${ROUTES.GH_EMPLEADOS}/${s.idempleado}`)}
                style={{ border: 'none', background: 'none', padding: 0, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                <b>{s.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{s.cargo ?? s.documento}</div>
              </button>
            ) },
            { label: 'Solicitó', render: (s) => <>{s.autoservicio ? 'El trabajador' : s.solicita || '—'}<div style={{ fontSize: 11.5, color: '#64748b' }}>{fh(s.fechasolicitud)}</div></> },
            { label: 'Soporte', render: (s) => <VerArchivo url={s.soporteurl} /> },
            { label: 'Estado', render: (s) => (
              <>
                <Estado v={s.estado} />
                {s.estado !== 'PENDIENTE' && <div style={{ fontSize: 11.5, color: '#64748b' }}>{s.responde} · {fh(s.fecharespuesta)}{s.respuesta && <div>{s.respuesta}</div>}</div>}
              </>
            ) },
            { label: '', align: 'right', render: (s) => s.estado === 'PENDIENTE' && (
              <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                {s.idsolicita === yo
                  ? <span style={{ fontSize: 12, color: '#64748b', alignSelf: 'center' }}>Debe aprobarla otra persona</span>
                  : <Btn small variant="success" icon="check" disabled={ocupado}
                    onClick={() => { if (window.confirm(`¿Aprobar y aplicar este cambio de ${s.empleado}?\n\n${s.resumen}`)) aprobar.mutate(s); }}>Aprobar</Btn>}
                <Btn small variant="secondary" icon="close" disabled={ocupado}
                  onClick={() => { const r = pedirMotivo(s.idsolicita === yo ? 'retirar la solicitud' : 'rechazar la solicitud'); if (r) rechazar.mutate({ s, respuesta: r }); }}>
                  {s.idsolicita === yo ? 'Retirar' : 'Rechazar'}
                </Btn>
              </div>
            ) },
          ]} />
      </Card>
    </Layout>
  );
};
