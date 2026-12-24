import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Alerta, Badge, Card, Encabezado, Select, Tabla, errorMsg, fd, hh, money } from './ghUi';
import type { Hueco } from './CoberturaPage';

interface AlertasAusentismo {
  sinSoporte: { idausencia: number; empleado: string; tipo: string; fechainicio: string; fechafin: string; estado: string }[];
  recobrosSinRadicar: { idausencia: number; empleado: string; fechafin: string; estimado: number; diasSinRadicar: number }[];
  vacacionesAcumuladas: { idempleado: number; empleado: string; pendientes: number; periodos: number }[];
}
interface AlertasTurnos {
  semana: string; mes: string;
  cercaMaximo: { idempleado: number; empleado: string; horas: number; jornadaSemanal: number }[];
  descansoCorto: { idempleado: number; empleado: string; entre: string; horas: number; minimo: number }[];
  domingos: { idempleado: number; empleado: string; domingos: number }[];
  extrasSinAprobar: { idempleado: number; empleado: string; extras: number }[];
}
interface AlertasPesv {
  porVencer: { idempleado: number; empleado: string; documento: string; vence: string }[];
  sinPrueba: { idempleado: number; empleado: string; ultima: string | null }[];
  siniestrosSinInvestigar: { idsiniestro: number; fecha: string; lugar: string; gravedad: string; empleado: string | null }[];
  excesosRepetidos: { idempleado: number; empleado: string; detalle: string }[];
  verificaciones: { idempleado: number; empleado: string; detalle: string }[];
  calibraciones: { idequipo: number; equipo: string; vence: string; vencida: boolean }[];
  documentosBuses: { detalle: string; vencido: boolean }[];
}
interface AlertasCumplimiento {
  fecha: string;
  items: { clave: string; modulo: string; alerta: string; quien: string; detalle: string; grave: boolean; ruta: string }[];
  errores: string[];
}
interface Fila { clave: string; modulo: string; alerta: string; quien: string; detalle: string; grave: boolean; ir: string }
const MODULOS = ['Ausentismo', 'Turnos', 'PESV', 'SST', 'Comités', 'Disciplinario', 'Selección', 'Formación', 'Desempeño', 'Bienestar', 'Indicadores'];

/** Una sola tabla con lo que hay que atender en Gestión Humana: operación diaria, cumplimiento y desarrollo. */
export const AlertasOperacionPage = () => {
  const nav = useNavigate();
  const [modulo, setModulo] = useState('');
  const a = useQuery({ queryKey: ['gh', 'alertas', 'ausentismo'], queryFn: () => gh.get<AlertasAusentismo>('/ausencias/alertas') });
  const t = useQuery({ queryKey: ['gh', 'alertas', 'turnos'], queryFn: () => gh.get<AlertasTurnos>('/turnos/alertas') });
  const p = useQuery({ queryKey: ['gh', 'alertas', 'pesv'], queryFn: () => gh.get<AlertasPesv>('/pesv/alertas') });
  const c = useQuery({ queryKey: ['gh', 'coberturas', 'PENDIENTE'], queryFn: () => gh.get<Hueco[]>('/coberturas', { estado: 'PENDIENTE' }), retry: false });
  const k = useQuery({ queryKey: ['gh', 'alertas', 'cumplimiento'], queryFn: () => gh.get<AlertasCumplimiento>('/alertas/cumplimiento'), retry: false });

  const filas: Fila[] = [];
  for (const x of c.data ?? []) {
    filas.push({ clave: `cob${x.idcobertura}`, modulo: 'Ausentismo', alerta: 'Hueco sin cubrir', quien: x.empleado, grave: true, ir: ROUTES.GH_COBERTURA,
      detalle: `${x.tipo === 'VIAJE' ? `Viaje ${x.codigoviaje} (${x.placa})` : `Turno ${x.turno ?? ''}`} del ${fd(x.fecha)} ${x.inicio.slice(11, 16)} · ${x.ausencia}` });
  }
  for (const x of a.data?.sinSoporte ?? []) filas.push({ clave: `ss${x.idausencia}`, modulo: 'Ausentismo', alerta: 'Sin soporte', quien: x.empleado, grave: x.estado === 'APROBADA', ir: ROUTES.GH_AUSENTISMO, detalle: `${x.tipo} del ${fd(x.fechainicio)} al ${fd(x.fechafin)}` });
  for (const x of a.data?.recobrosSinRadicar ?? []) filas.push({ clave: `rc${x.idausencia}`, modulo: 'Ausentismo', alerta: 'Recobro sin radicar', quien: x.empleado, grave: true, ir: `${ROUTES.GH_AUSENTISMO}?tab=recobros`, detalle: `${x.diasSinRadicar} días desde el fin de la incapacidad · estimado ${money(x.estimado)}` });
  for (const x of a.data?.vacacionesAcumuladas ?? []) filas.push({ clave: `va${x.idempleado}`, modulo: 'Ausentismo', alerta: 'Vacaciones acumuladas', quien: x.empleado, grave: x.periodos >= 2, ir: ROUTES.GH_VACACIONES, detalle: `${x.pendientes.toLocaleString('es-CO')} días pendientes (${x.periodos.toLocaleString('es-CO')} períodos)` });
  for (const x of t.data?.cercaMaximo ?? []) filas.push({ clave: `cm${x.idempleado}`, modulo: 'Turnos', alerta: 'Cerca del máximo semanal', quien: x.empleado, grave: x.horas > x.jornadaSemanal, ir: ROUTES.GH_TURNOS, detalle: `${hh(x.horas)} de ${x.jornadaSemanal} h esta semana` });
  for (const x of t.data?.descansoCorto ?? []) filas.push({ clave: `dc${x.idempleado}${x.entre}`, modulo: 'Turnos', alerta: 'Descanso insuficiente', quien: x.empleado, grave: true, ir: ROUTES.GH_TURNOS, detalle: `${hh(x.horas)} entre ${x.entre} (mínimo ${x.minimo} h)` });
  for (const x of t.data?.domingos ?? []) filas.push({ clave: `do${x.idempleado}`, modulo: 'Turnos', alerta: 'Domingos trabajados', quien: x.empleado, grave: false, ir: ROUTES.GH_TURNOS, detalle: `${x.domingos} domingos en el mes: dominical habitual, corresponde descanso compensatorio` });
  for (const x of t.data?.extrasSinAprobar ?? []) filas.push({ clave: `ex${x.idempleado}`, modulo: 'Turnos', alerta: 'Extras sin aprobar', quien: x.empleado, grave: false, ir: ROUTES.GH_APROBACION_HORAS, detalle: `${hh(x.extras)} extra en el mes sin aprobación antes del corte` });
  for (const x of p.data?.porVencer ?? []) filas.push({ clave: `pv${x.idempleado}${x.documento}`, modulo: 'PESV', alerta: 'Por vencer', quien: x.empleado, grave: false, ir: `${ROUTES.GH_PESV_FICHA}?id=${x.idempleado}`, detalle: `${x.documento} vence el ${fd(x.vence)}` });
  for (const x of p.data?.verificaciones ?? []) filas.push({ clave: `rv${x.idempleado}`, modulo: 'PESV', alerta: 'RUNT / SIMIT', quien: x.empleado, grave: /RUNT: Novedad/.test(x.detalle), ir: `${ROUTES.GH_PESV_FICHA}?id=${x.idempleado}`, detalle: x.detalle });
  for (const x of p.data?.sinPrueba ?? []) filas.push({ clave: `sp${x.idempleado}`, modulo: 'PESV', alerta: 'Sin prueba de alcohol', quien: x.empleado, grave: false, ir: `${ROUTES.GH_PESV}?tab=pruebas`, detalle: x.ultima ? `Última el ${fd(x.ultima)}` : 'Nunca' });
  for (const x of p.data?.excesosRepetidos ?? []) filas.push({ clave: `er${x.idempleado}`, modulo: 'PESV', alerta: 'Excesos de velocidad', quien: x.empleado, grave: true, ir: `${ROUTES.GH_PESV_FICHA}?id=${x.idempleado}`, detalle: x.detalle });
  for (const x of p.data?.siniestrosSinInvestigar ?? []) filas.push({ clave: `si${x.idsiniestro}`, modulo: 'PESV', alerta: 'Siniestro sin investigar', quien: x.empleado ?? '—', grave: true, ir: `${ROUTES.GH_PESV}?tab=siniestros`, detalle: `${fd(x.fecha)} · ${x.lugar}` });
  for (const x of p.data?.calibraciones ?? []) filas.push({ clave: `ca${x.idequipo}`, modulo: 'PESV', alerta: 'Calibración', quien: x.equipo, grave: x.vencida, ir: ROUTES.GH_PESV_EQUIPOS, detalle: `${x.vencida ? 'Vencida' : 'Vence'} el ${fd(x.vence)}` });
  (p.data?.documentosBuses ?? []).forEach((x, i) => filas.push({ clave: `db${i}`, modulo: 'PESV', alerta: x.vencido ? 'Bus no puede salir' : 'Documento del bus', quien: '—', grave: x.vencido, ir: ROUTES.VEHICULOS, detalle: x.detalle }));

  for (const x of k.data?.items ?? []) filas.push({ clave: `k${x.clave}`, modulo: x.modulo, alerta: x.alerta, quien: x.quien, detalle: x.detalle, grave: x.grave, ir: x.ruta });

  const visibles = filas.filter((f) => !modulo || f.modulo === modulo).sort((x, y) => Number(y.grave) - Number(x.grave));
  const error = [a.error, t.error, p.error, k.error].find(Boolean);
  const modulos = [...MODULOS.filter((m) => filas.some((f) => f.modulo === m)), ...new Set(filas.map((f) => f.modulo).filter((m) => !MODULOS.includes(m)))];
  return (
    <Layout>
      <Encabezado icono="notifications_active" titulo="Alertas de Gestión Humana" subtitulo="Operación diaria, SG-SST, comités, disciplinario, selección, formación, bienestar e indicadores: lo que hay que atender" />
      {error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      <Card>
        <div style={{ width: 220, marginBottom: 12 }}>
          <Select value={modulo} onChange={setModulo} vacio={`Todos los módulos (${filas.length})`}
            opciones={modulos.map((x) => ({ value: x, label: `${x} (${filas.filter((f) => f.modulo === x).length})` }))} />
        </div>
        <Tabla cargando={a.isLoading || t.isLoading || p.isLoading || k.isLoading} filas={visibles} clave={(x) => x.clave} vacio="Sin alertas: todo al día" onFila={(x) => nav(x.ir)}
          columnas={[
            { label: 'Módulo', render: (x) => <span style={{ fontSize: 12.5, color: '#475569' }}>{x.modulo}</span> },
            { label: 'Alerta', render: (x) => <Badge tone={x.grave ? 'red' : 'amber'}>{x.alerta}</Badge> },
            { label: 'Quién', render: (x) => <b>{x.quien}</b> },
            { label: 'Detalle', render: (x) => <span style={{ fontSize: 12.5 }}>{x.detalle}</span> },
          ]} />
        {!!k.data?.errores?.length && (
          <p style={{ fontSize: 12, color: '#b45309', margin: '10px 0 0' }}>
            No se pudieron revisar: {k.data.errores.map((e) => e.split(":")[0]).join(", ")}. Las demás alertas sí están completas.
          </p>
        )}
      </Card>
    </Layout>
  );
};
