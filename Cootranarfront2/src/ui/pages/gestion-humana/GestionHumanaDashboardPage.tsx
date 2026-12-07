import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Card, CardHeader, Btn, StatCard, Tabla, Alerta, money, errorMsg, BLUE, Encabezado, Estado, fd, etiqueta } from './ghUi';

/** Tablero de Gestión Humana: indicadores, alertas de contratos, prueba y documentos, ausentes hoy. */
export const GestionHumanaDashboardPage = () => {
  const nav = useNavigate();
  const tablero = useQuery({ queryKey: ['gh', 'dashboard'], queryFn: () => gh.get('/dashboard') });
  const alertas = useQuery({ queryKey: ['gh', 'alertas'], queryFn: () => gh.get('/alertas') });
  const d = tablero.data;
  const a = alertas.data;
  const empleado = (id: number) => nav(`${ROUTES.GH_EMPLEADOS}/${id}`);

  return (
    <Layout>
      <Encabezado icono="diversity_3" titulo="Gestión Humana" subtitulo={d ? `Corte al ${fd(d.fecha)}` : 'Personal, contratos y ausentismo'}>
        <Btn variant="secondary" icon="person_add" onClick={() => nav(`${ROUTES.GH_EMPLEADOS}?nuevo=1`)}>Nuevo empleado</Btn>
        <Btn variant="secondary" icon="calendar_view_week" onClick={() => nav(ROUTES.GH_TURNOS)}>Turnos</Btn>
        <Btn icon="event_busy" onClick={() => nav(ROUTES.GH_AUSENTISMO)}>Ausentismo</Btn>
      </Encabezado>
      {(tablero.error || alertas.error) && <Alerta msg={{ tipo: 'err', texto: errorMsg(tablero.error || alertas.error) }} />}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12, marginBottom: 16 }}>
        <StatCard icon="groups" label="Empleados activos" valor={d?.resumen.activos ?? '…'} detalle={d ? `${d.resumen.sincontrato} sin contrato · ${d.resumen.retirados} retirados` : undefined} />
        <StatCard icon="payments" label="Salarios básicos" valor={d ? money(d.resumen.nominabase) : '…'} detalle="Suma mensual de contratos vigentes" tone="#15803d" />
        <StatCard icon="event_busy" label="Ausentes hoy" valor={d?.resumen.ausentesHoy ?? '…'} tone="#b45309" />
        <StatCard icon="pending_actions" label="Solicitudes por aprobar" valor={d?.totalesAlertas.ausenciasPendientes ?? '…'} tone={d?.totalesAlertas.ausenciasPendientes ? '#b91c1c' : BLUE} />
        <StatCard icon="health_and_safety" label="Conductores no habilitados" valor={d?.totalesAlertas.conductores ?? '…'} detalle="Con alerta o inhabilitados (PESV)" tone={d?.totalesAlertas.conductores ? '#b91c1c' : BLUE} />
        <StatCard icon="no_accounts" label="Activos sin cuenta" valor={d?.resumen.sincuenta ?? '…'} detalle="No pueden usar el autoservicio" tone="#64748b" />
      </div>

      <Card style={{ marginBottom: 16 }}>
        <CardHeader icon="contract" title={`Contratos por vencer o vencidos (${a?.contratos.length ?? 0})`}>
          <Btn small variant="secondary" icon="open_in_new" onClick={() => nav(ROUTES.GH_CONTRATOS)}>Ver contratos</Btn>
        </CardHeader>
        <Tabla cargando={alertas.isLoading} filas={a?.contratos ?? []} clave={(k: any) => k.idcontrato} vacio="Ningún contrato vence en el período de alerta"
          onFila={(k: any) => empleado(k.idempleado)}
          columnas={[
            { label: 'Contrato', render: (k: any) => <b>{k.numero}</b> },
            { label: 'Empleado', render: (k: any) => <>{k.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{k.cargo}</div></> },
            { label: 'Tipo', render: (k: any) => etiqueta(k.tipo) },
            { label: 'Vence', render: (k: any) => fd(k.fechafin) },
            { label: 'Días', align: 'right', render: (k: any) => <b style={{ color: k.diasRestantes < 0 ? '#b91c1c' : undefined }}>{k.diasRestantes}</b> },
            { label: 'Estado', render: (k: any) => <Estado v={k.estadoAlerta} /> },
            { label: 'Qué hacer', render: (k: any) => <span style={{ fontSize: 12, color: '#475569' }}>{k.mensaje}</span> },
          ]} />
      </Card>

      {!!a?.conductores?.length && (
        <Card style={{ marginBottom: 16 }}>
          <CardHeader icon="health_and_safety" title={`Conductores con alerta o inhabilitados (${a.conductores.length})`}>
            <Btn small variant="secondary" icon="open_in_new" onClick={() => nav(ROUTES.GH_PESV)}>PESV</Btn>
          </CardHeader>
          <Tabla filas={a.conductores} clave={(x: any) => x.idempleado} onFila={() => nav(ROUTES.GH_PESV)}
            columnas={[
              { label: 'Conductor', render: (x: any) => x.empleado },
              { label: 'Estado', render: (x: any) => <Estado v={x.estado} /> },
              { label: 'Motivos', render: (x: any) => <span style={{ fontSize: 12, color: '#475569' }}>{x.motivos.join(' · ')}</span> },
            ]} />
        </Card>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16, marginBottom: 16 }}>
        <Card>
          <CardHeader icon="hourglass_bottom" title={`Períodos de prueba por terminar (${a?.periodosPrueba.length ?? 0})`} />
          <Tabla cargando={alertas.isLoading} filas={a?.periodosPrueba ?? []} clave={(k: any) => k.idcontrato} vacio="Ninguno en el período de alerta"
            onFila={(k: any) => empleado(k.idempleado)}
            columnas={[
              { label: 'Empleado', render: (k: any) => k.empleado },
              { label: 'Contrato', render: (k: any) => k.numero },
              { label: 'Termina', render: (k: any) => fd(k.fechafinprueba) },
            ]} />
        </Card>
        <Card>
          <CardHeader icon="description" title={`Documentos vencidos o por vencer (${a?.documentos.length ?? 0})`} />
          <Tabla cargando={alertas.isLoading} filas={a?.documentos ?? []} clave={(x: any) => x.iddocumento} vacio="Sin documentos por vencer"
            onFila={(x: any) => nav(`${ROUTES.GH_EMPLEADOS}/${x.idempleado}?tab=documentos`)}
            columnas={[
              { label: 'Empleado', render: (x: any) => x.empleado },
              { label: 'Documento', render: (x: any) => <>{etiqueta(x.tipo)}<div style={{ fontSize: 11.5, color: '#64748b' }}>{x.nombre}</div></> },
              { label: 'Vence', render: (x: any) => <span style={{ color: x.vencido ? '#b91c1c' : undefined, fontWeight: x.vencido ? 700 : 400 }}>{fd(x.fechavencimiento)}</span> },
            ]} />
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 16 }}>
        <Card>
          <CardHeader icon="beach_access" title={`Ausentes hoy (${d?.ausentesHoy.length ?? 0})`} />
          <Tabla cargando={tablero.isLoading} filas={d?.ausentesHoy ?? []} clave={(x: any) => x.idausencia} vacio="Todo el personal está disponible hoy"
            onFila={(x: any) => empleado(x.idempleado)}
            columnas={[
              { label: 'Empleado', render: (x: any) => x.empleado },
              { label: 'Motivo', render: (x: any) => etiqueta(x.tipo) },
              { label: 'Regresa', render: (x: any) => `después del ${fd(x.fechafin)}` },
            ]} />
        </Card>
        <Card>
          <CardHeader icon="account_tree" title="Personal por área">
            <Btn small variant="secondary" icon="open_in_new" onClick={() => nav(ROUTES.GH_ESTRUCTURA)}>Estructura</Btn>
          </CardHeader>
          <Tabla cargando={tablero.isLoading} filas={d?.porArea ?? []} clave={(x: any) => x.idarea} vacio="Sin áreas activas"
            columnas={[
              { label: 'Área', render: (x: any) => x.area },
              { label: 'Empleados', align: 'right', render: (x: any) => x.empleados },
              { label: 'Plazas', align: 'right', render: (x: any) => x.plazas },
              { label: 'Ocupación', align: 'right', render: (x: any) => x.plazas ? `${Math.round((x.empleados / x.plazas) * 100)} %` : '—' },
            ]} />
          {!!d?.contratosPorTipo.length && (
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: '#475569' }}>
              <b>Contratos vigentes:</b>
              {d.contratosPorTipo.map((t: any) => <span key={t.tipo}>{etiqueta(t.tipo)}: <b>{t.cantidad}</b></span>)}
            </div>
          )}
        </Card>
      </div>
    </Layout>
  );
};
