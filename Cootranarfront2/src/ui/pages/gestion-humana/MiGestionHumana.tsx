import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  gh,
  miNomina,
  type Ausencia,
  type CertificadoDetalle,
  type CertificadoFila,
  type EvaluacionDesempeno,
  type Habilitacion,
  type Paginado,
  type Programacion,
  type SaldoVacaciones,
  type SolicitudCambio,
} from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, Check, DIAS_SEMANA, Estado, Field, Input, Modal, SaldoVacacionesView, Tabla,
  Tabs, TextoLargo, VerArchivo, errorMsg, escHtml, etiqueta, fd, hh, imprimirDocumento, MESES, money, useMensaje,
  Select, SubirArchivo, useCiudades,
} from './ghUi';
import { NuevaAusenciaModal, AusenciaDetalleModal } from './AusenciaModales';
import { HabilitacionDetalle } from './PesvPage';
import { MiInspeccion } from './PesvControles';
import { CalificarModal } from './DesempenoPage';
import { imprimirCertificadoLaboral } from './IndicadoresGhPage';
import { MiParticipacion } from './MiParticipacion';
import { ChecklistPanel } from './ExpedienteEmpleado';
import { AprobacionHoras } from './AprobacionHorasPage';

type SubTab = 'ausencias' | 'hoja' | 'documentos' | 'turnos' | 'desempeno' | 'procesos' | 'participacion';

/** Autoservicio del empleado: vacaciones/permisos, desprendibles, certificados, turnos, PESV, desempeño, SST y procesos. */
export function MiGestionHumana() {
  const m = useMensaje();
  const [sub, setSub] = useState<SubTab>('ausencias');
  const [nueva, setNueva] = useState<string | null>(null);
  const [ver, setVer] = useState<Ausencia | null>(null);
  const [editarDatos, setEditarDatos] = useState(false);

  const perfil = useQuery({
    queryKey: ['gh', 'mi', 'perfil'], retry: false,
    queryFn: () => gh.get<{ empleado: any; vacaciones: SaldoVacaciones }>('/mi/perfil'),
  });
  const lista = useQuery({
    queryKey: ['gh', 'mi', 'ausencias'], enabled: !!perfil.data,
    queryFn: () => gh.get<Paginado<Ausencia>>('/mi/ausencias', { limit: 50 }),
  });

  if (perfil.isLoading) return <Card><p>Cargando…</p></Card>;
  if (perfil.error) {
    return (
      <Card>
        <CardHeader icon="badge" title="Mi Gestión Humana" />
        <p style={{ fontSize: 13.5, color: '#475569' }}>{errorMsg(perfil.error, 'No encontramos tu hoja de vida.')}</p>
      </Card>
    );
  }
  const e = perfil.data!.empleado;
  const activo = e.estado === 'ACTIVO';

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="badge" title="Mi vinculación">
          <Btn small variant="secondary" icon="edit" onClick={() => setEditarDatos(true)}>Actualizar mis datos</Btn>
          {activo && <>
            <Btn small icon="beach_access" onClick={() => setNueva('VACACIONES')}>Solicitar vacaciones</Btn>
            <Btn small variant="secondary" icon="schedule" onClick={() => setNueva('PERMISO')}>Pedir permiso</Btn>
            <Btn small variant="secondary" icon="medical_services" onClick={() => setNueva('INC_GENERAL')}>Reportar incapacidad</Btn>
          </>}
        </CardHeader>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13.5, marginBottom: 12 }}>
          <span><b>Cargo:</b> {e.cargo ?? '—'}{e.area ? ` · ${e.area}` : ''}</span>
          <span><b>Contrato:</b> {e.numerocontrato ? `${e.numerocontrato} (${etiqueta(e.tipocontrato)})` : '—'}</span>
          <span><b>Ingreso:</b> {fd(e.fechaingreso)}</span>
          {e.fechafincontrato && <span><b>Vence:</b> {fd(e.fechafincontrato)}</span>}
          <Estado v={e.estado} />
        </div>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', fontSize: 13, color: '#475569', marginBottom: 12 }}>
          <span><b>Teléfono:</b> {e.telefono ?? '—'}</span>
          <span><b>Correo:</b> {e.correo ?? '—'}</span>
          <span><b>Dirección:</b> {e.direccion ?? '—'}{e.ciudad ? ` · ${e.ciudad}` : ''}</span>
        </div>
        <b style={{ fontSize: 13 }}>Saldo de vacaciones (días hábiles)</b>
        <div style={{ marginTop: 6 }}><SaldoVacacionesView s={perfil.data!.vacaciones} /></div>
      </Card>

      <Tabs value={sub} onChange={setSub} tabs={[
        { id: 'ausencias', label: 'Vacaciones y permisos', icon: 'event_note' },
        { id: 'hoja', label: 'Mi hoja de vida', icon: 'folder_open' },
        { id: 'documentos', label: 'Desprendibles y certificados', icon: 'receipt_long' },
        { id: 'turnos', label: 'Turnos, PESV y SST', icon: 'calendar_view_week' },
        { id: 'desempeno', label: 'Desempeño y formación', icon: 'grading' },
        { id: 'procesos', label: 'Procesos', icon: 'gavel' },
        { id: 'participacion', label: 'Bienestar, clima y comités', icon: 'volunteer_activism' },
      ]} />

      {sub === 'participacion' && <MiParticipacion onOk={m.ok} />}

      {sub === 'ausencias' && (
        <Card>
          <CardHeader icon="event_note" title="Mis solicitudes de ausencia" />
          <Tabla cargando={lista.isLoading} filas={lista.data?.items ?? []} clave={(a) => a.idausencia} onFila={setVer} vacio="Aún no tienes solicitudes"
            columnas={[
              { label: 'Tipo', render: (a) => <>{a.nombretipo}{a.subtipo && <div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(a.subtipo)}</div>}</> },
              { label: 'Desde', render: (a) => fd(a.fechainicio) },
              { label: 'Hasta', render: (a) => fd(a.fechafin) },
              { label: 'Días', align: 'right', render: (a) => a.horas ? `${Number(a.horas)} h` : `${a.diashabiles} háb.` },
              { label: 'Soporte', render: (a) => <span onClick={(x) => x.stopPropagation()}><VerArchivo url={a.soporteurl} /></span> },
              { label: 'Respuesta', render: (a) => <span style={{ fontSize: 12 }}>{a.respuesta ?? '—'}</span> },
              { label: 'Estado', render: (a) => <Estado v={a.estado} /> },
            ]} />
        </Card>
      )}

      {editarDatos && <MisDatosModal e={e} onClose={() => setEditarDatos(false)} onOk={() => { setEditarDatos(false); m.ok('Tus datos de contacto quedaron actualizados'); }} />}
      {sub === 'hoja' && <div style={{ display: 'grid', gap: 16 }}><ChecklistPanel propio /><MisSolicitudes e={e} onOk={m.ok} /></div>}
      {sub === 'documentos' && <MisDocumentosYDesprendibles onOk={m.ok} onErr={m.err} />}
      {sub === 'turnos' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <MiInspeccion onOk={m.ok} />
          <MisTurnos />
          <AprobacionHoras jefe />
          <MiHabilitacion />
          <MiSst />
        </div>
      )}
      {sub === 'desempeno' && <MiDesempenoYFormacion onOk={m.ok} onErr={m.err} />}
      {sub === 'procesos' && <MisProcesos onOk={m.ok} />}

      {nueva && <NuevaAusenciaModal propio tipoInicial={nueva} onClose={() => setNueva(null)}
        onOk={() => { setNueva(null); m.ok('Solicitud enviada a Gestión Humana'); }} />}
      {ver && <AusenciaDetalleModal propio a={ver} onClose={() => setVer(null)} onCambio={(t) => { setVer(null); m.ok(t); }} />}
    </div>
  );
}

/** Desprendibles de pago (ms-contabilidad) y certificados laborales (ms-gestion-humana). */
function MisDocumentosYDesprendibles({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const qc = useQueryClient();
  const [dirigidoa, setDirigido] = useState('A quien interese');
  const [consalario, setConSalario] = useState(true);
  const desps = useQuery({ queryKey: ['gh', 'mi', 'desprendibles'], retry: false, queryFn: miNomina.desprendibles });
  const certs = useQuery({ queryKey: ['gh', 'mi', 'certificados'], retry: false, queryFn: () => gh.get<CertificadoFila[]>('/mi/certificados') });

  const expedir = useMutation({
    mutationFn: () => gh.post<CertificadoDetalle>('/mi/certificados', { dirigidoa, consalario }),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'certificados'] }); imprimirCertificadoLaboral(c); onOk(`Certificado ${c.codigo} expedido`); },
    onError: onErr,
  });

  const verDesprendible = async (idnomina: number) => {
    try {
      const d = await miNomina.desprendible(idnomina);
      const emp = d.empleados?.[0];
      if (!emp) return;
      const filas = (emp.conceptos ?? emp.lineas ?? []).map((x: any) =>
        `<tr><td>${escHtml(x.concepto ?? x.descripcion)}</td><td class="r">${x.devengado ? escHtml(money(x.devengado)) : ''}</td><td class="r">${x.deducido ? escHtml(money(x.deducido)) : ''}</td></tr>`
      ).join('');
      imprimirDocumento(`Desprendible ${d.nomina?.anio}-${d.nomina?.mes}`, `
        <div style="max-width:720px;margin:0 auto;font-family:system-ui,sans-serif">
          <h2 style="margin:0;color:#0D3B8E">Desprendible de Pago</h2>
          <p style="font-size:13px;color:#475569">${escHtml(d.nomina?.descripcion ?? '')} · Empleado: <b>${escHtml(emp.nombre ?? emp.empleado)}</b> (${escHtml(emp.documento ?? '')})</p>
          <table><thead><tr><th>Concepto</th><th class="r">Devengado</th><th class="r">Deducido</th></tr></thead><tbody>${filas}</tbody></table>
          <p style="text-align:right;font-size:15px"><b>Neto a pagar: ${escHtml(money(emp.neto ?? emp.netopagar ?? 0))}</b></p>
        </div>`);
    } catch (e) { onErr(e); }
  };

  const reimprimirCert = async (id: number) => {
    try { imprimirCertificadoLaboral(await gh.get<CertificadoDetalle>(`/mi/certificados/${id}`)); }
    catch (e) { onErr(e); }
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Card>
        <CardHeader icon="workspace_premium" title="Certificado laboral inmediato" />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ flex: '1 1 240px' }}><Input value={dirigidoa} onChange={(e) => setDirigido(e.target.value)} placeholder="Dirigido a…" /></div>
          <Check label="Con salario" checked={consalario} onChange={setConSalario} />
          <Btn small icon="print" disabled={expedir.isPending} onClick={() => expedir.mutate()}>Generar e imprimir</Btn>
        </div>
        <Tabla cargando={certs.isLoading} filas={certs.data ?? []} clave={(c) => c.idcertificado} vacio="Aún no has generado certificados"
          columnas={[
            { label: 'Código', render: (c) => <Badge tone="blue">{c.codigo}</Badge> },
            { label: 'Dirigido a', render: (c) => c.dirigidoa },
            { label: 'Salario', render: (c) => c.consalario ? 'Sí' : 'No' },
            { label: 'Fecha', render: (c) => fd(c.fechaexpedicion) },
            { label: '', align: 'right', render: (c) => <Btn small variant="secondary" icon="print" onClick={() => reimprimirCert(c.idcertificado)}>Imprimir</Btn> },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="receipt_long" title="Mis desprendibles de nómina" />
        <Tabla cargando={desps.isLoading} filas={desps.data ?? []} clave={(n) => n.idnomina} vacio="Aún no tienes desprendibles causados"
          columnas={[
            { label: 'Período', render: (n) => <b>{MESES[(n.mes || 1) - 1]} {n.anio}</b> },
            { label: 'Descripción', render: (n) => n.descripcion ?? 'Nómina mensual' },
            { label: 'Fecha pago', render: (n) => fd(n.fechapago) },
            { label: '', align: 'right', render: (n) => <Btn small variant="secondary" icon="print" onClick={() => verDesprendible(n.idnomina)}>Ver / Imprimir</Btn> },
          ]} />
      </Card>
    </div>
  );
}

/** Programación propia: esta semana y la siguiente. */
function MisTurnos() {
  const q = useQuery({ queryKey: ['gh', 'mi', 'turnos'], retry: false, queryFn: () => gh.get<{ desde: string; hasta: string; items: Programacion[] }>('/mi/turnos') });
  if (q.isLoading || q.error || !q.data?.items.length) return null;
  const dia = (f: string) => DIAS_SEMANA[(new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7];
  return (
    <Card>
      <CardHeader icon="calendar_view_week" title={`Mis turnos (${fd(q.data.desde)} al ${fd(q.data.hasta)})`} />
      <Tabla filas={q.data.items} clave={(x) => x.idprogramacion}
        columnas={[
          { label: 'Día', render: (x) => <b>{dia(x.fecha)} {fd(x.fecha)}</b> },
          { label: 'Qué', render: (x) => (x.tipo === 'DESCANSO' ? 'Descanso' : x.tipo === 'VIAJE' ? `Viaje · ${x.lugar ?? ''}` : `${x.nombreturno ?? 'Turno'}${x.lugar ? ` · ${x.lugar}` : ''}`) },
          { label: 'Horario', render: (x) => (x.inicio ? `${x.inicio.slice(11, 16)} a ${x.fin?.slice(11, 16)}${x.fin && x.fin.slice(0, 10) !== x.fecha ? ' (día siguiente)' : ''}` : '—') },
          { label: 'Horas', align: 'right', render: (x) => (x.horas ? hh(x.horas) : '—') },
          { label: 'Nota', render: (x) => <span style={{ fontSize: 12 }}>{x.observacion ?? ''}</span> },
        ]} />
    </Card>
  );
}

/** Estado PESV del conductor (solo aparece si el empleado es conductor). */
function MiHabilitacion() {
  const q = useQuery({ queryKey: ['gh', 'mi', 'habilitacion'], retry: false, queryFn: () => gh.get<Habilitacion>('/mi/habilitacion') });
  if (!q.data) return null;
  return (
    <Card>
      <CardHeader icon="health_and_safety" title="Mi habilitación como conductor (PESV)">
        <Estado v={q.data.estado} />
      </CardHeader>
      <HabilitacionDetalle h={q.data} />
      {q.data.estado !== 'HABILITADO' && <p style={{ fontSize: 12.5, color: '#475569', marginBottom: 0 }}>Si algún dato no está al día, lleva el soporte a Gestión Humana.</p>}
    </Card>
  );
}

/** Mis exámenes ocupacionales y EPP entregados. */
function MiSst() {
  const q = useQuery({ queryKey: ['gh', 'mi', 'sst'], retry: false, queryFn: () => gh.get<{ examenes: any[]; entregas: any[] }>('/mi/sst') });
  if (!q.data) return null;
  return (
    <Card>
      <CardHeader icon="medical_services" title="Mis exámenes ocupacionales y EPP" />
      <Tabla filas={q.data.examenes} clave={(x) => x.idexamen} vacio="Sin exámenes registrados"
        columnas={[
          { label: 'Tipo', render: (x) => etiqueta(x.tipo) },
          { label: 'Fecha', render: (x) => fd(x.fecha) },
          { label: 'Concepto', render: (x) => <Estado v={x.concepto} /> },
          { label: 'Próximo', render: (x) => fd(x.fechavencimiento) },
        ]} />
      {!!q.data.entregas.length && (
        <div style={{ marginTop: 14 }}>
          <b style={{ fontSize: 13 }}>Elementos (EPP / dotación) entregados</b>
          <Tabla filas={q.data.entregas} clave={(x) => x.identrega}
            columnas={[
              { label: 'Elemento', render: (x) => x.elemento },
              { label: 'Fecha', render: (x) => fd(x.fecha) },
              { label: 'Cant. / Talla', render: (x) => `${x.cantidad}${x.talla ? ` · ${x.talla}` : ''}` },
              { label: 'Reposición', render: (x) => fd(x.fechareposicion) },
            ]} />
        </div>
      )}
    </Card>
  );
}

/** Evaluaciones de desempeño propias, evaluaciones a cargo (si es jefe) y capacitaciones. */
function MiDesempenoYFormacion({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const qc = useQueryClient();
  const mias = useQuery({ queryKey: ['gh', 'mi', 'desempeno'], retry: false, queryFn: () => gh.get<EvaluacionDesempeno[]>('/mi/desempeno') });
  const aCargo = useQuery({ queryKey: ['gh', 'mi', 'a-cargo'], retry: false, queryFn: () => gh.get<EvaluacionDesempeno[]>('/mi/evaluaciones-a-cargo') });
  const caps = useQuery({ queryKey: ['gh', 'mi', 'capacitaciones'], retry: false, queryFn: () => gh.get<any[]>('/mi/capacitaciones') });
  const [calificarId, setCalificarId] = useState<number | null>(null);

  const conocer = useMutation({
    mutationFn: (id: number) => gh.patch(`/mi/desempeno/${id}/conocer`, { comentario: 'Recibida y conocida' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'desempeno'] }); onOk('Evaluación marcada como conocida'); },
    onError: onErr,
  });

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {!!aCargo.data?.length && (
        <Card>
          <CardHeader icon="supervisor_account" title="Evaluaciones de mi equipo por calificar" />
          <Tabla filas={aCargo.data} clave={(e) => e.idevaluacion} onFila={(e) => setCalificarId(e.idevaluacion)}
            columnas={[
              { label: 'Colaborador', render: (e) => <b>{e.empleado}</b> },
              { label: 'Ciclo', render: (e) => e.ciclo },
              { label: 'Resultado', align: 'right', render: (e) => e.resultado ?? '—' },
              { label: 'Estado', render: (e) => <Estado v={e.estado} /> },
            ]} />
        </Card>
      )}
      <Card>
        <CardHeader icon="grading" title="Mis evaluaciones de desempeño" />
        <Tabla cargando={mias.isLoading} filas={mias.data ?? []} clave={(e) => e.idevaluacion} vacio="Aún no tienes evaluaciones finalizadas"
          columnas={[
            { label: 'Ciclo', render: (e) => <><b>{e.ciclo}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{fd(e.desde)} al {fd(e.hasta)}</div></> },
            { label: 'Resultado', align: 'right', render: (e) => e.resultado != null ? <b>{e.resultado} / 100</b> : '—' },
            { label: 'Nivel', render: (e) => e.nivel ? <Estado v={e.nivel} /> : '—' },
            { label: 'Plan de mejora', render: (e) => <span style={{ fontSize: 12 }}>{e.planmejora ?? '—'}</span> },
            {
              label: 'Conocimiento', align: 'right', render: (e) => e.fechaconocimiento
                ? <Badge tone="green">Conocida</Badge>
                : <Btn small variant="secondary" onClick={() => conocer.mutate(e.idevaluacion)}>Confirmar lectura</Btn>,
            },
          ]} />
      </Card>
      <Card>
        <CardHeader icon="school" title="Mis capacitaciones" />
        <Tabla cargando={caps.isLoading} filas={caps.data ?? []} clave={(k) => k.idcapacitacion} vacio="Sin capacitaciones registradas"
          columnas={[
            { label: 'Tema', render: (k) => <b>{k.tema}</b> },
            { label: 'Categoría', render: (k) => etiqueta(k.categoria) },
            { label: 'Fecha', render: (k) => fd(k.fecha) },
            { label: 'Horas', align: 'right', render: (k) => hh(k.horas) },
            { label: 'Aprobó', render: (k) => <Badge tone={k.aprobo ? 'green' : 'amber'}>{k.aprobo ? 'Sí' : 'Pendiente'}</Badge> },
          ]} />
      </Card>
      {calificarId && <CalificarModal propio idevaluacion={calificarId} onClose={() => setCalificarId(null)} onOk={(t) => { setCalificarId(null); qc.invalidateQueries({ queryKey: ['gh', 'mi', 'a-cargo'] }); onOk(t); }} />}
    </div>
  );
}

/** Procesos disciplinarios del empleado (con opción de impugnar dentro del plazo). */
function MisProcesos({ onOk }: { onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['gh', 'mi', 'procesos'], retry: false, queryFn: () => gh.get<any[]>('/mi/procesos') });
  const [impId, setImpId] = useState<number | null>(null);
  const [arg, setArg] = useState('');
  const mut = useMutation({
    mutationFn: () => gh.post(`/mi/procesos/${impId}/impugnar`, { argumentosimpugnacion: arg }),
    onSuccess: () => { setImpId(null); setArg(''); qc.invalidateQueries({ queryKey: ['gh', 'mi', 'procesos'] }); onOk('Impugnación enviada'); },
  });
  return (
    <Card>
      <CardHeader icon="gavel" title="Mis procesos disciplinarios" />
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(p) => p.idproceso} vacio="No registras procesos disciplinarios"
        columnas={[
          { label: 'Número', render: (p) => <b>{p.numero}</b> },
          { label: 'Hechos', render: (p) => fd(p.fechahechos) },
          { label: 'Decisión', render: (p) => p.decision ? <Estado v={p.decision} /> : '—' },
          { label: 'Estado', render: (p) => <Estado v={p.estado} /> },
          {
            label: '', align: 'right', render: (p) => p.plazos?.impugnable && (
              <Btn small variant="secondary" onClick={() => setImpId(p.idproceso)}>Impugnar (hasta {fd(p.plazos.limiteImpugnacion)})</Btn>
            ),
          },
        ]} />
      {impId && (
        <Modal titulo="Presentar impugnación" onClose={() => setImpId(null)} ancho={540}>
          {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
          <Field label="Argumentos de la impugnación" required><TextoLargo rows={4} value={arg} onChange={(e) => setArg(e.target.value)} /></Field>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Btn variant="secondary" onClick={() => setImpId(null)}>Cancelar</Btn>
            <Btn disabled={!arg.trim() || mut.isPending} onClick={() => mut.mutate()}>Enviar impugnación</Btn>
          </div>
        </Modal>
      )}
    </Card>
  );
}

/** Datos que el trabajador no puede cambiar solo: los pide y Gestión Humana los aprueba. */
function MisSolicitudes({ e, onOk }: { e: any; onOk: (t: string) => void }) {
  const [pedir, setPedir] = useState(false);
  const q = useQuery({ queryKey: ['gh', 'mi', 'solicitudes'], retry: false, queryFn: () => gh.get<SolicitudCambio[]>('/mi/solicitudes') });
  return (
    <Card>
      <CardHeader icon="edit_note" title="Cambios que he pedido">
        <Btn small icon="add" onClick={() => setPedir(true)}>Pedir un cambio</Btn>
      </CardHeader>
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(s) => s.idsolicitud} vacio="No has pedido cambios en tus datos"
        columnas={[
          { label: 'Fecha', render: (s) => fd(s.fechasolicitud) },
          { label: 'Cambio', render: (s) => s.resumen },
          { label: 'Respuesta', render: (s) => s.respuesta ?? '—' },
          { label: 'Estado', render: (s) => <Estado v={s.estado} /> },
        ]} />
      {pedir && <PedirCambioModal e={e} onClose={() => setPedir(false)} onOk={() => { setPedir(false); onOk('Solicitud enviada a Gestión Humana'); }} />}
    </Card>
  );
}

function PedirCambioModal({ e, onClose, onOk }: { e: any; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState<Record<string, string>>({});
  const [soporteurl, setSoporte] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () => gh.post('/mi/solicitudes', { ...f, soporteurl }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'solicitudes'] }); onOk(); },
  });
  const set = (k: string) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const txt = (k: string, label: string, max = 80) => <Field label={label}><Input value={f[k] ?? ''} maxLength={max} placeholder={e[k] ?? ''} onChange={(x) => set(k)(x.target.value)} /></Field>;
  const cuenta = !!(f.banco || f.tipocuenta || f.numerocuenta);
  return (
    <Modal titulo="Pedir un cambio en mi hoja de vida" onClose={onClose} ancho={620}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Escribe solo lo que cambió. Gestión Humana lo revisa antes de aplicarlo.</p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {txt('eps', 'EPS')}{txt('afp', 'Fondo de pensiones')}{txt('fondocesantias', 'Fondo de cesantías')}{txt('cajacompensacion', 'Caja de compensación')}
        <Field label="Estado civil"><Select value={f.estadocivil ?? ''} onChange={set('estadocivil')} vacio="Sin cambio" opciones={['SOLTERO', 'CASADO', 'UNION_LIBRE', 'SEPARADO', 'DIVORCIADO', 'VIUDO']} /></Field>
        {txt('banco', 'Banco')}
        <Field label="Tipo de cuenta"><Select value={f.tipocuenta ?? ''} onChange={set('tipocuenta')} vacio="Sin cambio" opciones={['AHORROS', 'CORRIENTE', 'NOMINA']} /></Field>
        {txt('numerocuenta', 'Número de cuenta', 30)}
      </div>
      <Field label={cuenta ? 'Certificado bancario' : 'Soporte'} required={cuenta}><SubirArchivo propio value={soporteurl} onChange={setSoporte} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="send" disabled={mut.isPending || !Object.values(f).some((v) => v.trim()) || (cuenta && !soporteurl)} onClick={() => mut.mutate()}>Enviar</Btn>
      </div>
    </Modal>
  );
}

/** El empleado actualiza sus datos de contacto (teléfono, correo, dirección y ciudad). */
function MisDatosModal({ e, onClose, onOk }: { e: any; onClose: () => void; onOk: () => void }) {
  const qc = useQueryClient();
  const ciudades = useCiudades();
  const [f, setF] = useState({
    telefono: e.telefono ?? '', correo: e.correo ?? '', direccion: e.direccion ?? '', idciudad: e.idciudad ? String(e.idciudad) : '',
  });
  const mut = useMutation({
    mutationFn: () => gh.patch('/mi/datos', {
      telefono: f.telefono.trim() || null, correo: f.correo.trim() || null, direccion: f.direccion.trim() || null,
      idciudad: f.idciudad ? Number(f.idciudad) : null,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh', 'mi', 'perfil'] }); onOk(); },
  });
  return (
    <Modal titulo="Actualizar mis datos de contacto" onClose={onClose} ancho={560}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
        Para cambiar la cuenta de pago o la seguridad social use «Mi hoja de vida»: Gestión Humana lo revisa con el soporte.
      </p>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Teléfono"><Input value={f.telefono} maxLength={30} onChange={(x) => setF({ ...f, telefono: x.target.value })} /></Field>
        <Field label="Correo"><Input type="email" value={f.correo} onChange={(x) => setF({ ...f, correo: x.target.value })} /></Field>
        <Field label="Dirección" style={{ gridColumn: '1 / -1' }}><Input value={f.direccion} maxLength={200} onChange={(x) => setF({ ...f, direccion: x.target.value })} /></Field>
        <Field label="Ciudad">
          <Select value={f.idciudad} onChange={(v) => setF({ ...f, idciudad: v })} vacio="Sin ciudad"
            opciones={(ciudades.data ?? []).map((c) => ({ value: String(c.idciudad), label: c.nombre }))} />
        </Field>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={mut.isPending} onClick={() => mut.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}
