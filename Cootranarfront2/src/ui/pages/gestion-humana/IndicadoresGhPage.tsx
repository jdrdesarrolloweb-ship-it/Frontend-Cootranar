import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { gh, type CertificadoDetalle, type CertificadoFila } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Alerta, Badge, BLUE, Btn, Card, CardHeader, Check, EmpleadoPicker, Encabezado, Field, Input, Modal, StatCard, Tabla,
  Tabs, errorMsg, escHtml, etiqueta, exportarExcel, fd, hoyCO, imprimirDocumento, money, useMensaje, usePuedeGestionar,
  useTabUrl,
  IrA,
} from './ghUi';
import { ROUTES } from '../../../shared/constants';

/** Imprime un certificado laboral oficial con su código de verificación. */
export function imprimirCertificadoLaboral(c: CertificadoDetalle) {
  const emp = (c as any).empleado && typeof (c as any).empleado === 'object' ? (c as any).empleado : null;
  const nombreEmp = emp?.nombre ?? c.empleado;
  const docEmp = emp ? `${emp.tipodocumento} ${emp.documento}` : c.documento;
  const filasContratos = (c.contratos ?? []).map((k) => `
    <tr>
      <td>${escHtml(k.numero)}</td>
      <td>${escHtml(k.cargo)} (${escHtml(k.area)})</td>
      <td>${escHtml(etiqueta(k.tipo))}</td>
      <td>${escHtml(fd(k.fechainicio))}</td>
      <td>${k.vigente ? '<b>Vigente</b>' : escHtml(fd(k.fechafin))}</td>
      ${c.consalario ? `<td class="r">${escHtml(money(k.salario ?? 0))}${k.salariointegral ? ' (Integral)' : ''}</td>` : ''}
    </tr>`).join('');

  const html = `
    <div style="max-width:740px;margin:0 auto;font-family:system-ui,sans-serif;line-height:1.55;color:#0f172a">
      <div style="text-align:center;border-bottom:2px solid #0D3B8E;padding-bottom:12px;margin-bottom:24px">
        <h2 style="margin:0;color:#0D3B8E">${escHtml(c.empresa?.razonsocial ?? 'COOTRANAR')}</h2>
        ${c.empresa?.nit ? `<div style="font-size:12px;color:#475569">NIT ${escHtml(c.empresa.nit)}${c.empresa.dv ? `-${escHtml(c.empresa.dv)}` : ''}</div>` : ''}
        ${c.empresa?.direccion ? `<div style="font-size:12px;color:#64748b">${escHtml(c.empresa.direccion)}${c.empresa.ciudad ? ` · ${escHtml(c.empresa.ciudad)}` : ''}</div>` : ''}
      </div>
      <p style="text-align:right;font-size:13px;color:#475569">Fecha de expedición: ${escHtml(fd(c.fechaexpedicion))}</p>
      <p style="font-weight:700;margin:20px 0 8px">${escHtml(c.dirigidoa || 'A quien interese')}</p>
      <h3 style="text-align:center;margin:18px 0;letter-spacing:0.06em">CERTIFICADO LABORAL</h3>
      <p>La empresa <b>${escHtml(c.empresa?.razonsocial ?? 'COOTRANAR')}</b> certifica que <b>${escHtml(nombreEmp)}</b>, identificado(a) con documento <b>${escHtml(docEmp)}</b>, registra la siguiente vinculación laboral:</p>
      <table style="margin:16px 0">
        <thead><tr><th>Contrato</th><th>Cargo / Área</th><th>Tipo</th><th>Inicio</th><th>Fin</th>${c.consalario ? '<th class="r">Salario mensual</th>' : ''}</tr></thead>
        <tbody>${filasContratos}</tbody>
      </table>
      <p style="margin-top:24px">Se expide a solicitud del interesado(a).</p>
      <div style="margin-top:44px">
        <div style="border-top:1px solid #334155;width:280px;padding-top:6px">
          <b>${escHtml(c.firmante?.nombre || 'Dirección de Gestión Humana')}</b><br/>
          <span style="font-size:12px;color:#475569">${escHtml(c.firmante?.cargo || 'Gestión Humana')}</span>
        </div>
      </div>
      <div style="margin-top:32px;padding:12px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;display:flex;align-items:center;gap:16px">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(`${window.location.origin}/verificar-certificado/${c.codigo}`)}" alt="QR verificación" width="84" height="84" style="border-radius:4px;border:1px solid #cbd5e1;background:#fff" />
        <div style="font-size:12px;color:#475569">
          <b>Verificación electrónica de autenticidad</b><br/>
          Código: <b style="color:#0D3B8E;letter-spacing:0.08em">${escHtml(c.codigo)}</b><br/>
          Escanee el código QR o ingrese a ${escHtml(`${window.location.origin}/verificar-certificado/${c.codigo}`)}
        </div>
      </div>
    </div>`;
  imprimirDocumento(`Certificado laboral ${c.codigo}`, html);
}

type Tab = 'planta' | 'rotacion' | 'ausentismo' | 'certificados';
const TABS: readonly Tab[] = ['planta', 'rotacion', 'ausentismo', 'certificados'];

export const IndicadoresGhPage = () => {
  const [tab, setTab] = useTabUrl<Tab>('planta', TABS);
  const [anio, setAnio] = useState(Number(hoyCO().slice(0, 4)));
  const m = useMensaje();
  const q = useQuery({ queryKey: ['gh', 'indicadores', anio], queryFn: () => gh.get<any>('/indicadores', { anio }) });
  const d = q.data;

  const exportar = () => {
    if (!d) return;
    exportarExcel(`indicadores-gh-${anio}`, [
      { nombre: 'Rotación mensual', filas: d.rotacion.meses },
      { nombre: 'Ausentismo mensual', filas: d.ausentismo.meses },
      { nombre: 'Planta por área', filas: d.planta.porArea },
    ]);
  };

  return (
    <Layout>
      <Encabezado icono="analytics" titulo="Indicadores y certificados" subtitulo="Planta, rotación, ausentismo, vencimientos y expedición de certificados laborales">
        <Input type="number" value={anio} onChange={(e) => setAnio(Number(e.target.value) || anio)} style={{ width: 95 }} />
        <IrA ruta={ROUTES.GH_INDICADORES_METAS} icono="flag">Metas</IrA>
        {d && <Btn variant="secondary" icon="download" onClick={exportar}>Exportar Excel</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}

      {d && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10, marginBottom: 16 }}>
          <StatCard icon="groups" label="Planta activa" valor={d.planta.total} detalle={`Nómina base: ${money(d.planta.nominaBase)}`} />
          <StatCard icon="sync_alt" label={`Rotación ${anio}`} valor={d.rotacion.anual.rotacion != null ? `${d.rotacion.anual.rotacion} %` : '—'}
            detalle={`${d.rotacion.anual.ingresos} ing. · ${d.rotacion.anual.retiros} ret.`} tone="#b45309" />
          <StatCard icon="event_busy" label={`Ausentismo ${anio}`} valor={d.ausentismo.anual.tasa != null ? `${d.ausentismo.anual.tasa} %` : '—'}
            detalle={`${d.ausentismo.anual.diasPerdidos} días hábiles perdidos`} tone="#b91c1c" />
          <StatCard icon="school" label="Cobertura formación" valor={d.capacitacion?.cobertura?.porcentaje != null ? `${d.capacitacion.cobertura.porcentaje} %` : '—'}
            detalle={d.capacitacion ? `${d.capacitacion.total.realizadas} capacitaciones` : undefined} tone="#15803d" />
          <StatCard icon="notifications_active" label="Alertas activas"
            valor={Object.values(d.vencimientos ?? {}).reduce((s: number, v: any) => s + (Number(v) || 0), 0)}
            detalle={`Contratos: ${d.vencimientos.contratos} · Exámenes: ${d.vencimientos.examenes} · PESV: ${d.vencimientos.conductores}`} tone={BLUE} />
        </div>
      )}

      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'planta', label: 'Planta y demografía', icon: 'groups' },
        { id: 'rotacion', label: 'Rotación', icon: 'sync_alt' },
        { id: 'ausentismo', label: 'Ausentismo', icon: 'event_busy' },
        { id: 'certificados', label: 'Certificados laborales', icon: 'workspace_premium' },
      ]} />

      {tab === 'planta' && d && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader icon="account_tree" title="Planta por área" />
            <Tabla filas={d.planta.porArea} clave={(r: any) => r.area}
              columnas={[
                { label: 'Área', render: (r: any) => <b>{r.area}</b> },
                { label: 'Empleados', align: 'right', render: (r: any) => r.empleados },
                { label: 'Nómina base', align: 'right', render: (r: any) => money(r.nominaBase) },
                { label: 'Salario promedio', align: 'right', render: (r: any) => money(r.salarioPromedio) },
              ]} />
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <Card>
              <CardHeader icon="contract" title="Por tipo de contrato" />
              <Tabla filas={d.planta.porTipoContrato} clave={(r: any) => r.tipo}
                columnas={[{ label: 'Tipo', render: (r: any) => etiqueta(r.tipo) }, { label: 'Cantidad', align: 'right', render: (r: any) => r.cantidad }]} />
            </Card>
            <Card>
              <CardHeader icon="cake" title="Por rango de edad" />
              <Tabla filas={d.planta.porEdad} clave={(r: any) => r.rango}
                columnas={[{ label: 'Edad', render: (r: any) => r.rango }, { label: 'Cantidad', align: 'right', render: (r: any) => r.cantidad }]} />
            </Card>
            <Card>
              <CardHeader icon="history" title="Por antigüedad" />
              <Tabla filas={d.planta.porAntiguedad} clave={(r: any) => r.rango}
                columnas={[{ label: 'Antigüedad', render: (r: any) => r.rango }, { label: 'Cantidad', align: 'right', render: (r: any) => r.cantidad }]} />
            </Card>
          </div>
        </div>
      )}

      {tab === 'rotacion' && d && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader icon="sync_alt" title={`Rotación mensual ${anio}`} />
            <Tabla filas={d.rotacion.meses} clave={(r: any) => r.mes}
              columnas={[
                { label: 'Mes', render: (r: any) => <b>{r.mes}</b> },
                { label: 'Planta inicio', align: 'right', render: (r: any) => r.plantaInicio },
                { label: 'Planta fin', align: 'right', render: (r: any) => r.plantaFin },
                { label: 'Ingresos', align: 'right', render: (r: any) => r.ingresos },
                { label: 'Retiros', align: 'right', render: (r: any) => r.retiros },
                { label: 'Rotación', align: 'right', render: (r: any) => r.rotacion != null ? `${r.rotacion} %` : '—' },
                { label: 'Rotación general', align: 'right', render: (r: any) => r.rotacionGeneral != null ? `${r.rotacionGeneral} %` : '—' },
              ]} />
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Card>
              <CardHeader icon="help" title="Retiros por motivo" />
              <Tabla filas={d.rotacion.porMotivo} clave={(r: any) => r.motivo} vacio="Sin retiros en el año"
                columnas={[{ label: 'Motivo', render: (r: any) => etiqueta(r.motivo) }, { label: 'Cantidad', align: 'right', render: (r: any) => r.cantidad }]} />
            </Card>
            <Card>
              <CardHeader icon="account_tree" title="Retiros por área" />
              <Tabla filas={d.rotacion.porArea} clave={(r: any) => r.area} vacio="Sin retiros en el año"
                columnas={[{ label: 'Área', render: (r: any) => r.area }, { label: 'Retiros', align: 'right', render: (r: any) => r.retiros }]} />
            </Card>
          </div>
        </div>
      )}

      {tab === 'ausentismo' && d && (
        <div style={{ display: 'grid', gap: 16 }}>
          <Card>
            <CardHeader icon="event_busy" title={`Ausentismo mensual ${anio} (sin vacaciones)`} />
            <Tabla filas={d.ausentismo.meses} clave={(r: any) => r.mes}
              columnas={[
                { label: 'Mes', render: (r: any) => <b>{r.mes}</b> },
                { label: 'Días hábiles perdidos', align: 'right', render: (r: any) => r.diasPerdidos },
                { label: 'Días programados', align: 'right', render: (r: any) => r.diasProgramados },
                { label: 'Tasa ausentismo', align: 'right', render: (r: any) => r.tasa != null ? `${r.tasa} %` : '—' },
              ]} />
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <Card>
              <CardHeader icon="category" title="Por tipo de ausencia" />
              <Tabla filas={d.ausentismo.porTipo} clave={(r: any) => r.tipo} vacio="Sin ausencias en el año"
                columnas={[
                  { label: 'Tipo', render: (r: any) => etiqueta(r.tipo) },
                  { label: 'Días', align: 'right', render: (r: any) => r.diasPerdidos },
                  { label: 'Participación', align: 'right', render: (r: any) => r.participacion != null ? `${r.participacion} %` : '—' },
                ]} />
            </Card>
            <Card>
              <CardHeader icon="account_tree" title="Por área" />
              <Tabla filas={d.ausentismo.porArea} clave={(r: any) => r.area} vacio="Sin ausencias en el año"
                columnas={[
                  { label: 'Área', render: (r: any) => r.area },
                  { label: 'Días', align: 'right', render: (r: any) => r.diasPerdidos },
                  { label: 'Tasa', align: 'right', render: (r: any) => r.tasa != null ? `${r.tasa} %` : '—' },
                ]} />
            </Card>
          </div>
        </div>
      )}

      {tab === 'certificados' && <TabCertificados onOk={m.ok} onErr={m.err} />}
    </Layout>
  );
};

function TabCertificados({ onOk, onErr }: { onOk: (t: string) => void; onErr: (e: unknown) => void }) {
  const puede = usePuedeGestionar();
  const [modal, setModal] = useState(false);
  const lista = useQuery({ queryKey: ['gh', 'certificados'], queryFn: () => gh.get<CertificadoFila[]>('/certificados') });
  const imprimir = async (id: number) => {
    try {
      const c = await gh.get<CertificadoDetalle>(`/certificados/${id}`);
      imprimirCertificadoLaboral(c);
    } catch (e) { onErr(e); }
  };
  return (
    <Card>
      <CardHeader icon="workspace_premium" title="Certificados laborales expedidos">
        {puede && <Btn small icon="add" onClick={() => setModal(true)}>Expedir certificado</Btn>}
      </CardHeader>
      <Tabla cargando={lista.isLoading} filas={lista.data ?? []} clave={(c) => c.idcertificado} vacio="Sin certificados expedidos"
        columnas={[
          { label: 'Código', render: (c) => <Badge tone="blue">{c.codigo}</Badge> },
          { label: 'Empleado', render: (c) => <><b>{c.empleado}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{c.documento}</div></> },
          { label: 'Dirigido a', render: (c) => c.dirigidoa },
          { label: 'Con salario', render: (c) => c.consalario ? 'Sí' : 'No' },
          { label: 'Origen', render: (c) => c.autoservicio ? 'Autoservicio' : 'Gestión Humana' },
          { label: 'Fecha', render: (c) => fd(c.fechaexpedicion) },
          { label: '', align: 'right', render: (c) => <Btn small variant="secondary" icon="print" onClick={() => imprimir(c.idcertificado)}>Imprimir</Btn> },
        ]} />
      {modal && <ExpedirCertificadoModal onClose={() => setModal(false)} onOk={(t) => { setModal(false); onOk(t); }} />}
    </Card>
  );
}

function ExpedirCertificadoModal({ onClose, onOk }: { onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const [emp, setEmp] = useState<{ idempleado: number; nombrecompleto: string } | null>(null);
  const [dirigidoa, setDirigido] = useState('A quien interese');
  const [consalario, setConSalario] = useState(true);
  const mut = useMutation({
    mutationFn: () => gh.post<CertificadoDetalle>('/certificados', { idempleado: emp?.idempleado, dirigidoa, consalario }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['gh', 'certificados'] });
      imprimirCertificadoLaboral(c);
      onOk(`Certificado ${c.codigo} expedido`);
    },
  });
  return (
    <Modal titulo="Expedir certificado laboral" onClose={onClose} ancho={520}>
      {mut.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(mut.error) }} />}
      <Field label="Empleado" required><EmpleadoPicker value={emp} onChange={setEmp} /></Field>
      <Field label="Dirigido a"><Input value={dirigidoa} onChange={(e) => setDirigido(e.target.value)} /></Field>
      <div style={{ margin: '8px 0' }}><Check label="Incluir salario mensual" checked={consalario} onChange={setConSalario} /></div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="print" disabled={!emp || mut.isPending} onClick={() => mut.mutate()}>Expedir e imprimir</Btn>
      </div>
    </Modal>
  );
}
