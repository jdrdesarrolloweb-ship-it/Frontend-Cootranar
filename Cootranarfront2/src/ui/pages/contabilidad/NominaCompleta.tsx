/* eslint-disable react-refresh/only-export-components */
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, Btn, Card, CardHeader, CuentaSelect, Field, Grid, Kpi, Modal, Tabla, TerceroPicker,
  escHtml, exportarExcel, hoyCO, imprimirDocumento, inicioMes, inputStyle, money, pedirMotivo, tablaHtml, useMensaje,
} from './contUi';

/**
 * Sistema de nómina completo (funciones de Milenium): novedades, préstamos y libranzas, control de
 * asistencia, prima/cesantías/intereses/vacaciones, liquidación de contrato, desprendibles,
 * certificado de ingresos y retenciones, historia laboral, archivo para bancos y planilla de seguridad social.
 */

type Tipo = { codigo: string; nombre: string; clase: 'DEVENGO' | 'DEDUCCION'; unidad: 'HORAS' | 'DIAS' | 'VALOR'; salarial?: boolean };
const useCatalogo = () => useQuery({ queryKey: ['cont', 'nomina', 'catalogo'], queryFn: () => cont.get<{ tipos: Tipo[]; parametros: any }>('/nominas/catalogo'), staleTime: 300_000 });
const UNIDAD: Record<string, string> = { HORAS: 'horas', DIAS: 'días', VALOR: '$' };
const MOTIVOS: Record<string, string> = {
  RENUNCIA: 'Renuncia voluntaria', JUSTA_CAUSA: 'Despido con justa causa', SIN_JUSTA_CAUSA: 'Despido sin justa causa',
  MUTUO_ACUERDO: 'Mutuo acuerdo', FIN_CONTRATO: 'Terminación del plazo / obra', PERIODO_PRUEBA: 'Período de prueba',
};
const PRESTACIONES = [
  { id: 'PRIMA', label: 'Prima de servicios' }, { id: 'CESANTIAS', label: 'Cesantías' },
  { id: 'INTERESES', label: 'Intereses sobre cesantías' }, { id: 'VACACIONES', label: 'Vacaciones' },
];

/** Descarga un archivo de texto plano (archivos de banco y PILA: ASCII con fin de línea CRLF). */
export function descargarTexto(nombre: string, contenido: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: 'text/plain;charset=us-ascii' }));
  a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** HTML imprimible de los desprendibles de pago (respuesta de /nominas/:id/desprendibles o /mi/nomina/desprendibles/:id). */
export function htmlDesprendibles(d: any): string {
  return d.empleados.map((e: any) => `
        <div style="page-break-after:always">
          <h1>${escHtml(d.empresa.nombre)} · NIT ${escHtml(d.empresa.nit)}</h1>
          <div class="muted">Comprobante de pago de nómina · ${escHtml(d.nomina.periodo)} · ${escHtml(d.nomina.descripcion)} · pago ${escHtml(d.nomina.fechapago)}</div>
          <h2>${escHtml(e.nombre)} · CC ${escHtml(e.documento)}</h2>
          <div class="muted">${[e.cargo, e.departamento, e.centro, e.eps && `EPS ${e.eps}`, e.afp && `AFP ${e.afp}`].filter(Boolean).map(escHtml).join(' · ')}</div>
          <div class="muted">Salario básico ${money(e.salariobase)} · IBC ${money(e.ibc)}${e.banco ? ` · ${escHtml(e.banco)} ${escHtml(e.cuenta ?? '')}` : ''}</div>
          <h2>Devengos</h2>${tablaHtml([{ t: 'Concepto' }, { t: 'Cant.', r: true }, { t: 'Valor', r: true }], e.devengos.map((x: any) => [x.concepto, x.cantidad ?? '', money(x.valor)]), ['Total devengado', '', money(e.totalDevengado)])}
          <h2>Deducciones</h2>${tablaHtml([{ t: 'Concepto' }, { t: 'Valor', r: true }], e.deducciones.map((x: any) => [x.concepto, money(x.valor)]), ['Total deducciones', money(e.totalDeducciones)])}
          <h2 style="text-align:right">Neto a pagar: ${money(e.neto)}</h2>
          <p class="muted" style="margin-top:40px">Recibí conforme: ______________________________</p>
        </div>`).join('');
}

/** HTML imprimible del certificado de ingresos y retenciones (formulario 220). */
export function htmlCertificado220(c: any): string {
  return `
        <h1>Certificado de ingresos y retenciones por rentas de trabajo · Año gravable ${c.anio}</h1>
        <div class="muted">Formulario 220 — información para diligenciar en el formato prescrito por la DIAN</div>
        <h2>Retenedor</h2><p>${escHtml(c.retenedor.razonsocial)} · NIT ${escHtml(c.retenedor.nit)}${c.retenedor.dv !== '' ? `-${escHtml(c.retenedor.dv)}` : ''}</p>
        <h2>Trabajador</h2><p>${escHtml(c.empleado.tipodocumento)} ${escHtml(c.empleado.documento)} · ${escHtml(c.empleado.nombre)}</p>
        <h2>Concepto de los ingresos</h2>${tablaHtml([{ t: 'Concepto' }, { t: 'Valor', r: true }], c.ingresos.map((x: any) => [x.concepto, money(x.valor)]))}
        <h2>Concepto de los aportes y retención</h2>${tablaHtml([{ t: 'Concepto' }, { t: 'Valor', r: true }], c.aportes.map((x: any) => [x.concepto, money(x.valor)]))}
        ${c.nota ? `<p class="muted">${escHtml(c.nota)}</p>` : ''}
        <p style="margin-top:50px">Firma del retenedor: ______________________________</p>`;
}

// ════════════════════════════════════════════════════════════════════════════
// Herramientas dentro del detalle de una nómina
// ════════════════════════════════════════════════════════════════════════════
export function HerramientasNomina({ nomina, ok, err, onCambio }: { nomina: any; ok: (t: string) => void; err: (e: unknown) => void; onCambio: () => void }) {
  const qc = useQueryClient();
  const cat = useCatalogo();
  const borrador = nomina.estado === 'BORRADOR';
  const [editar, setEditar] = useState<any | null>(null);
  const refrescar = () => { qc.invalidateQueries({ queryKey: ['cont'] }); onCambio(); };
  const cuotas = useMutation({ mutationFn: () => cont.post(`/nominas/${nomina.idnomina}/novedades/cuotas`), onSuccess: (r: any) => { ok(r.agregadas.length ? `${r.agregadas.length} cuota(s) agregadas por ${money(r.total)}` : 'No hay cuotas pendientes para esta nómina'); refrescar(); }, onError: err });
  const ausencias = useMutation({
    mutationFn: () => cont.post(`/nominas/${nomina.idnomina}/novedades/ausentismo`),
    onSuccess: (r: any) => {
      const extra = [...(r.avisos ?? []), ...(r.omitidos ?? []).map((o: any) => `${o.empleado ?? `#${o.idausencia}`}: ${o.motivo}`)];
      ok(`${r.agregadas.length ? `${r.agregadas.length} ausencia(s) de Gestión Humana agregadas por ${money(r.total)}` : 'No hay ausencias aprobadas para el período'}${extra.length ? ` · revisar: ${extra.join('; ')}` : ''}`);
      refrescar();
    },
    onError: err,
  });
  const turnosGh = useMutation({
    mutationFn: () => cont.post(`/nominas/${nomina.idnomina}/novedades/turnos`),
    onSuccess: (r: any) => {
      const aprob = r.turnosConExtrasAprobadas ? ` (${r.turnosConExtrasAprobadas} turno(s) con extras reloj aprobadas)` : '';
      const omit = (r.omitidos ?? []).length ? ` · ${r.omitidos.length} omitido(s)` : '';
      ok(r.agregadas.length
        ? `${r.agregadas.length} novedad(es) de turnos GH agregadas por ${money(r.total)}${aprob}${omit}`
        : `Sin recargos ni extras en la malla de turnos del período (${r.turnosEvaluados ?? 0} turnos evaluados)${omit}`);
      refrescar();
    },
    onError: err,
  });
  const horas = useMutation({ mutationFn: () => cont.post(`/nominas/${nomina.idnomina}/novedades/marcaciones`, {}), onSuccess: (r: any) => { ok(`${r.agregadas.length} novedad(es) de horas por ${money(r.total)}${r.omitidos.length ? ` · revisar: ${r.omitidos.map((o: any) => `${o.empleado} (${o.motivo})`).join('; ')}` : ''}`); refrescar(); }, onError: err });

  const imprimirDesprendibles = async (idtercero?: number) => {
    try {
      const d: any = await cont.get(`/nominas/${nomina.idnomina}/desprendibles`, { idtercero });
      const cuerpo = htmlDesprendibles(d);
      imprimirDocumento(`Desprendibles ${d.nomina.periodo}`, cuerpo);
    } catch (e) { err(e); }
  };
  const excelPlanilla = async () => {
    try {
      const d: any = await cont.get(`/nominas/${nomina.idnomina}/planilla`);
      exportarExcel(`planilla-nomina-${d.nomina.periodo}`, [
        { nombre: 'Empleados', filas: d.empleados.map((e: any) => ({ Documento: e.documento, Nombre: e.nombre, Cargo: e.cargo ?? '', Departamento: e.departamento ?? '', Centro: e.centro ?? '', IBC: e.ibc, Devengado: e.totalDevengado, Deducciones: e.totalDeducciones, Neto: e.neto })) },
        { nombre: 'Por departamento', filas: d.porDepartamento.map((g: any) => ({ Departamento: g.grupo, Empleados: g.empleados, Devengado: g.devengado, Deducciones: g.deducciones, Neto: g.neto, 'Aportes empleador': g.aportes, Provisiones: g.provisiones })) },
        { nombre: 'Por centro de costo', filas: d.porCentro.map((g: any) => ({ Centro: g.grupo, Empleados: g.empleados, Devengado: g.devengado, Deducciones: g.deducciones, Neto: g.neto, 'Aportes empleador': g.aportes, Provisiones: g.provisiones })) },
      ]);
    } catch (e) { err(e); }
  };
  const excelPila = async () => {
    try {
      const d: any = await cont.get(`/nominas/${nomina.idnomina}/seguridad-social`);
      exportarExcel(`seguridad-social-${d.periodo}`, [
        { nombre: 'Por empleado', filas: d.filas.map((f: any) => ({ 'Tipo doc.': f.tipodocumento, Documento: f.documento, Nombre: f.nombre, Días: f.dias, IBC: f.ibc, Novedades: f.novedades, EPS: f.eps, 'Salud trabajador': f.saludEmpleado, 'Salud empleador': f.saludEmpleador, 'Total salud': f.totalSalud, AFP: f.afp, 'Pensión trabajador': f.pensionEmpleado, 'Pensión empleador': f.pensionEmpleador, 'F. solidaridad': f.solidaridad, 'Total pensión': f.totalPension, 'Clase riesgo': f.claseRiesgo, '% ARL': f.porcArl, ARL: f.arl, Caja: f.caja, 'Aporte caja': f.aporteCaja, ICBF: f.icbf, SENA: f.sena, Faltantes: f.faltantes.join(', ') })) },
        { nombre: 'Por entidad', filas: d.resumen.map((r: any) => ({ Subsistema: r.subsistema, Entidad: r.entidad, Valor: r.valor })) },
      ]);
      ok(`Planilla de seguridad social: ${money(d.total)}. ${d.nota}`);
    } catch (e) { err(e); }
  };
  const archivoBanco = async (formato: 'xlsx' | 'csv') => {
    try {
      const d: any = await cont.get(`/nominas/${nomina.idnomina}/dispersion`);
      const filas = d.filas.map((f: any) => ({ 'Tipo doc.': f.tipodocumento, Documento: f.documento, Nombre: f.nombre, Banco: f.banco, 'Tipo cuenta': f.tipocuenta, Cuenta: f.numerocuenta, Valor: f.valor, Referencia: f.referencia, Correo: f.correo }));
      if (formato === 'xlsx') exportarExcel(`pago-nomina-${d.nomina.periodo}`, [{ nombre: 'Pagos', filas }]);
      else {
        const cab = Object.keys(filas[0] ?? { Documento: '' });
        const csv = [cab.join(';'), ...filas.map((f: any) => cab.map((k) => String(f[k] ?? '').replace(/;/g, ',')).join(';'))].join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = `pago-nomina-${d.nomina.periodo}.csv`; a.click(); URL.revokeObjectURL(a.href);
      }
      if (d.incompletos) err(new Error(`${d.incompletos} empleado(s) sin banco o cuenta. ${d.nota}`)); else ok(`Archivo de pago: ${money(d.total)}. ${d.nota}`);
    } catch (e) { err(e); }
  };

  const archivoPab = async () => {
    const sec = window.prompt('Secuencia de envío del día (1-99; no se puede repetir el mismo día):', '1');
    if (!sec) return;
    try {
      const r: any = await cont.get(`/nominas/${nomina.idnomina}/archivo-bancolombia`, { secuencia: sec });
      descargarTexto(r.nombre, r.contenido);
      const aviso = r.advertencias.length ? ` · revisar: ${r.advertencias.join('; ')}` : '';
      (r.advertencias.length ? err(new Error(`PAB con ${r.registros} pago(s) por ${money(r.total)}${aviso}`)) : ok(`Archivo PAB Bancolombia: ${r.registros} pago(s) por ${money(r.total)}, aplicación ${r.fechaAplicacion}`));
    } catch (e) { err(e); }
  };
  const archivoPila = async () => {
    try {
      const r: any = await cont.get(`/nominas/${nomina.idnomina}/archivo-pila`);
      descargarTexto(r.nombre, r.contenido);
      (r.advertencias.length ? err(new Error(`Plano PILA generado con pendientes: ${r.advertencias.join('; ')}`)) : ok(`Plano PILA ${r.periodoPension} (salud ${r.periodoSalud}). ${r.nota}`));
    } catch (e) { err(e); }
  };

  const tipos = cat.data?.tipos ?? [];
  return (
    <div style={{ marginTop: 16, borderTop: '1px solid #e8edf2', paddingTop: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 10 }}>
        <b style={{ fontSize: 13, marginRight: 'auto' }}>Novedades e informes</b>
        {borrador && <>
          <Btn small variant="secondary" icon="request_quote" disabled={cuotas.isPending} onClick={() => cuotas.mutate()}>Traer cuotas de préstamos</Btn>
          <Btn small variant="secondary" icon="event_busy" disabled={ausencias.isPending} title="Vacaciones, licencias e incapacidades aprobadas en Gestión Humana (reemplaza las traídas antes)"
            onClick={() => ausencias.mutate()}>{ausencias.isPending ? 'Trayendo…' : 'Traer ausencias de Gestión Humana'}</Btn>
          <Btn small variant="secondary" icon="calendar_view_week" disabled={turnosGh.isPending} title="Modelo híbrido: recargos y extras de la malla programada + extras reales del reloj aprobadas por Gestión Humana"
            onClick={() => turnosGh.mutate()}>{turnosGh.isPending ? 'Trayendo…' : 'Traer turnos (GH híbrido)'}</Btn>
          <Btn small variant="secondary" icon="fingerprint" disabled={horas.isPending} onClick={() => horas.mutate()}>Horas desde marcaciones</Btn>
        </>}
        <Btn small variant="secondary" icon="receipt_long" onClick={() => imprimirDesprendibles()}>Desprendibles</Btn>
        <Btn small variant="secondary" icon="table_view" onClick={excelPlanilla}>Planilla resumida</Btn>
        <Btn small variant="secondary" icon="health_and_safety" onClick={excelPila}>Seguridad social</Btn>
        <Btn small variant="secondary" icon="account_balance" onClick={() => archivoBanco('xlsx')}>Archivo banco (Excel)</Btn>
        <Btn small variant="ghost" icon="description" onClick={() => archivoBanco('csv')}>CSV</Btn>
        <Btn small variant="secondary" icon="account_balance" onClick={archivoPab}>PAB Bancolombia</Btn>
        <Btn small variant="secondary" icon="upload_file" onClick={archivoPila}>Plano PILA</Btn>
      </div>
      <Tabla filas={nomina.detalle} clave={(d: any) => d.idtercero} columnas={[
        { label: 'Empleado', render: (d: any) => d.nombre },
        { label: 'Novedades', render: (d: any) => d.novedades?.length ? d.novedades.map((x: any) => `${x.nombre}${x.cantidad ? ` ${x.cantidad}` : ''}`).join(' · ') : <span style={{ color: '#94a3b8' }}>—</span> },
        { label: 'Retención', align: 'right', render: (d: any) => money(d.liquidacion.retencion ?? 0) },
        { label: 'Neto', align: 'right', render: (d: any) => <b>{money(d.liquidacion.neto)}</b> },
        { label: '', align: 'right', render: (d: any) => (
          <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
            {borrador && <Btn small variant="ghost" icon="edit_note" title="Editar novedades" onClick={() => setEditar({ empleado: d, filas: (d.novedades ?? []).map((x: any) => ({ tipo: x.tipo, cantidad: x.cantidad ?? '', valor: x.cantidad ? '' : x.valor, descripcion: x.descripcion ?? '', idprestamo: x.idprestamo, origen: x.origen })) })} />}
            <Btn small variant="ghost" icon="print" title="Desprendible" onClick={() => imprimirDesprendibles(d.idtercero)} />
          </div>) },
      ]} />
      {editar && <EditorNovedades nomina={nomina} tipos={tipos} estado={editar} onClose={() => setEditar(null)} ok={ok} err={err} onGuardado={() => { setEditar(null); refrescar(); }} />}
    </div>
  );
}

function EditorNovedades({ nomina, tipos, estado, onClose, ok, err, onGuardado }: { nomina: any; tipos: Tipo[]; estado: any; onClose: () => void; ok: (t: string) => void; err: (e: unknown) => void; onGuardado: () => void }) {
  const [filas, setFilas] = useState<any[]>(estado.filas);
  const porCodigo = useMemo(() => Object.fromEntries(tipos.map((t) => [t.codigo, t])), [tipos]);
  const guardar = useMutation({
    mutationFn: () => cont.put(`/nominas/${nomina.idnomina}/novedades/${estado.empleado.idtercero}`, {
      novedades: filas.filter((f) => f.tipo).map((f) => {
        const t = porCodigo[f.tipo];
        return { tipo: f.tipo, cantidad: t?.unidad === 'VALOR' ? undefined : Number(f.cantidad), valor: t?.unidad === 'VALOR' ? Number(f.valor) : undefined, descripcion: f.descripcion || undefined, idprestamo: f.idprestamo, origen: f.origen };
      }),
    }),
    onSuccess: (r: any) => { ok(r.aviso ? `Novedades guardadas. ${r.aviso}` : 'Novedades guardadas'); onGuardado(); }, onError: err,
  });
  const set = (i: number, c: any) => setFilas(filas.map((f, j) => (j === i ? { ...f, ...c } : f)));
  const grupos = [['DEVENGO', 'Devengos'], ['DEDUCCION', 'Deducciones']] as const;
  // Saldo de vacaciones del empleado (a hoy), visible cuando se registran vacaciones disfrutadas.
  const conVacaciones = filas.some((f) => f.tipo === 'VACACIONES');
  const vac = useQuery({
    queryKey: ['cont', 'nomina', 'vacaciones', estado.empleado.idtercero],
    queryFn: () => cont.get<any>(`/nominas/personal/${estado.empleado.idtercero}/vacaciones`),
    enabled: conVacaciones, staleTime: 60_000,
  });
  const diasVacaciones = filas.filter((f) => f.tipo === 'VACACIONES').reduce((a, f) => a + (Number(f.cantidad) || 0), 0);
  return (
    <Modal titulo={`Novedades · ${estado.empleado.nombre}`} onClose={onClose} ancho={900}>
      <p style={{ fontSize: 12, color: '#64748b', marginTop: 0 }}>Horas extras y recargos se valorizan con el salario base y la jornada vigente; incapacidades y licencias por días (la general: 2 días a cargo de la empresa y desde el 3.º al 66,67 % sin bajar del mínimo). Si hay ausencias, ajusta los días trabajados y el salario del empleado en la nómina.</p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr style={{ background: '#f8fafc', fontSize: 10.5, color: '#64748b', textTransform: 'uppercase' }}>
          {['Novedad', 'Cantidad', 'Valor', 'Descripción', ''].map((h) => <th key={h} style={{ padding: 8, textAlign: 'left' }}>{h}</th>)}
        </tr></thead>
        <tbody>
          {filas.map((f, i) => {
            const t = porCodigo[f.tipo];
            return (
              <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: 4, width: 300 }}>
                  <select value={f.tipo} onChange={(e) => set(i, { tipo: e.target.value, idprestamo: undefined, origen: undefined })} style={inputStyle} aria-label="Tipo de novedad">
                    <option value="">— Elegir —</option>
                    {grupos.map(([g, label]) => <optgroup key={g} label={label}>{tipos.filter((x) => x.clase === g).map((x) => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}</optgroup>)}
                  </select>
                  {f.origen && f.origen !== 'MANUAL' && <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>Origen: {f.origen === 'PRESTAMO' ? 'cuota de préstamo' : 'marcaciones'}</div>}
                </td>
                <td style={{ padding: 4, width: 120 }}>{t && t.unidad !== 'VALOR' && <input type="number" min={0} step="0.5" value={f.cantidad} onChange={(e) => set(i, { cantidad: e.target.value })} style={{ ...inputStyle, textAlign: 'right' }} placeholder={UNIDAD[t.unidad]} aria-label="Cantidad" />}</td>
                <td style={{ padding: 4, width: 140 }}>{t?.unidad === 'VALOR' ? <input type="number" min={0} value={f.valor} onChange={(e) => set(i, { valor: e.target.value })} style={{ ...inputStyle, textAlign: 'right' }} aria-label="Valor" /> : <span style={{ fontSize: 12, color: '#94a3b8' }}>se calcula</span>}</td>
                <td style={{ padding: 4 }}><input value={f.descripcion ?? ''} onChange={(e) => set(i, { descripcion: e.target.value })} style={inputStyle} aria-label="Descripción" /></td>
                <td style={{ padding: 4, width: 40 }}><Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => setFilas(filas.filter((_, j) => j !== i))} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {conVacaciones && (
        <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, fontSize: 12.5, background: vac.data && diasVacaciones > vac.data.pendientes ? '#fef2f2' : '#f0f9ff', color: '#334155' }}>
          {vac.isLoading && 'Consultando vacaciones pendientes…'}
          {vac.isError && <span style={{ color: '#b91c1c' }}>No se pudo consultar el saldo de vacaciones: {(vac.error as Error)?.message}</span>}
          {vac.data && <>
            Vacaciones a hoy: <b>{vac.data.pendientes} día(s) pendientes</b> · {vac.data.causados} causados, {vac.data.disfrutados} disfrutados, {vac.data.liquidados} pagados en dinero.
            {diasVacaciones > vac.data.pendientes && <div style={{ color: '#b91c1c', marginTop: 4 }}>Está registrando {diasVacaciones} día(s), más de los pendientes: serían vacaciones anticipadas.</div>}
          </>}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
        <Btn variant="secondary" icon="add" onClick={() => setFilas([...filas, { tipo: '', cantidad: '', valor: '', descripcion: '' }])}>Novedad</Btn>
        <div style={{ display: 'flex', gap: 8 }}>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn icon="save" disabled={guardar.isPending || filas.some((f) => f.tipo && (porCodigo[f.tipo]?.unidad === 'VALOR' ? !(Number(f.valor) > 0) : !(Number(f.cantidad) > 0)))} onClick={() => guardar.mutate()}>Guardar</Btn>
        </div>
      </div>
    </Modal>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Empleados: datos complementarios, historia laboral y certificado de ingresos y retenciones
// ════════════════════════════════════════════════════════════════════════════
export function EmpleadosNominaPanel() {
  const m = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cont', 'nomina', 'personal'], queryFn: () => cont.get<any[]>('/nominas/personal') });
  const [form, setForm] = useState<any | null>(null);
  const [hist, setHist] = useState<number | null>(null);
  const abrir = async (idtercero: number) => { try { setForm(await cont.get(`/nominas/personal/${idtercero}`)); } catch (e) { m.err(e); } };
  const guardar = useMutation({ mutationFn: () => cont.put(`/nominas/personal/${form.idtercero}`, form), onSuccess: () => { m.ok('Datos guardados'); setForm(null); qc.invalidateQueries({ queryKey: ['cont', 'nomina'] }); }, onError: (e) => m.err(e) });
  const sincronizar = useMutation({
    mutationFn: () => cont.post<any>('/nominas/personal/sincronizar-gestion-humana'),
    onSuccess: (r) => { m.ok(`${r.sincronizados} empleado(s) sincronizados desde Gestión Humana: ${r.creados} nuevo(s), ${r.actualizados} actualizado(s), ${r.retirados} con retiro.`); qc.invalidateQueries({ queryKey: ['cont'] }); },
    onError: (e) => m.err(e),
  });
  const certificado = async (e: any) => {
    const anio = window.prompt('Año gravable del certificado:', String(Number(hoyCO().slice(0, 4)) - (Number(hoyCO().slice(5, 7)) < 4 ? 1 : 0)));
    if (!anio) return;
    try {
      const c: any = await cont.get(`/nominas/personal/${e.idtercero}/certificado/${anio}`);
      imprimirDocumento(`Certificado de ingresos y retenciones ${anio}`, htmlCertificado220(c));
    } catch (er) { m.err(er); }
  };
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="groups" title="Empleados">
          <Btn small variant="secondary" icon="sync" disabled={sincronizar.isPending}
            title="Crea o actualiza los terceros y datos laborales con el último contrato de cada empleado en Gestión Humana"
            onClick={() => sincronizar.mutate()}>{sincronizar.isPending ? 'Sincronizando…' : 'Sincronizar desde Gestión Humana'}</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Los datos laborales básicos (contrato, salario, ingreso, cuenta) se registran en <b>Nómina electrónica › Datos del empleado</b>. Aquí se completan las entidades de seguridad social, la clase de riesgo ARL, el código de marcación (biométrico/tarjeta/QR) y los datos para la retención en la fuente.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(e: any) => e.idtercero} vacio="Sin empleados con datos laborales" columnas={[
          { label: 'Empleado', render: (e: any) => `${e.documento} · ${e.nombre}` },
          { label: 'Cargo', render: (e: any) => e.cargo ?? '—' },
          { label: 'Salario', align: 'right', render: (e: any) => money(e.salariobase) },
          { label: 'Ingreso', render: (e: any) => e.fechaingreso?.slice(0, 10) ?? '—' },
          { label: 'Estado', render: (e: any) => e.fecharetiro ? <Badge tone="red">Retirado {e.fecharetiro.slice(0, 10)}</Badge> : <Badge tone="green">Activo</Badge> },
          { label: '', align: 'right', render: (e: any) => (
            <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
              <Btn small variant="ghost" icon="edit" title="Datos complementarios" onClick={() => abrir(e.idtercero)} />
              <Btn small variant="ghost" icon="history" title="Historia laboral" onClick={() => setHist(e.idtercero)} />
              <Btn small variant="ghost" icon="workspace_premium" title="Certificado de ingresos y retenciones" onClick={() => certificado(e)} />
            </div>) },
        ]} />
      </Card>
      {form && (
        <Modal titulo={`Datos complementarios · ${form.nombre}`} onClose={() => setForm(null)} ancho={820}>
          {!form.tienedatos && <p style={{ color: '#b45309', fontSize: 12.5 }}>Primero registre los datos laborales del empleado en Nómina electrónica.</p>}
          <Grid cols={3}>
            <Field label="Cargo"><input value={form.cargo ?? ''} onChange={(e) => setForm({ ...form, cargo: e.target.value })} style={inputStyle} /></Field>
            <Field label="Departamento / área"><input value={form.departamento ?? ''} onChange={(e) => setForm({ ...form, departamento: e.target.value })} style={inputStyle} /></Field>
            <Field label="Código de marcación"><input value={form.codigomarcacion ?? ''} onChange={(e) => setForm({ ...form, codigomarcacion: e.target.value })} style={inputStyle} placeholder="Huella, tarjeta o QR" /></Field>
            <Field label="EPS"><input value={form.eps ?? ''} onChange={(e) => setForm({ ...form, eps: e.target.value })} style={inputStyle} /></Field>
            <Field label="Fondo de pensiones"><input value={form.afp ?? ''} onChange={(e) => setForm({ ...form, afp: e.target.value })} style={inputStyle} /></Field>
            <Field label="Fondo de cesantías"><input value={form.fondocesantias ?? ''} onChange={(e) => setForm({ ...form, fondocesantias: e.target.value })} style={inputStyle} /></Field>
            <Field label="Caja de compensación"><input value={form.cajacompensacion ?? ''} onChange={(e) => setForm({ ...form, cajacompensacion: e.target.value })} style={inputStyle} /></Field>
            <Field label="Clase de riesgo ARL"><select value={form.clasesriesgo ?? 1} onChange={(e) => setForm({ ...form, clasesriesgo: Number(e.target.value) })} style={inputStyle}>{[1, 2, 3, 4, 5].map((c) => <option key={c} value={c}>Clase {c}</option>)}</select></Field>
            <Field label="Código banco (ACH)"><input value={form.codigobanco ?? ''} onChange={(e) => setForm({ ...form, codigobanco: e.target.value })} style={inputStyle} placeholder={form.codigobancosugerido ? `${form.codigobancosugerido} (sugerido para ${form.banco})` : 'Ej. 1007 Bancolombia'} /></Field>
            <Field label="Código EPS (PILA)"><input value={form.codigoeps ?? ''} onChange={(e) => setForm({ ...form, codigoeps: e.target.value })} style={inputStyle} placeholder="Ej. EPS037" maxLength={6} /></Field>
            <Field label="Código AFP (PILA)"><input value={form.codigoafp ?? ''} onChange={(e) => setForm({ ...form, codigoafp: e.target.value })} style={inputStyle} placeholder="Ej. 230301" maxLength={6} /></Field>
            <Field label="Código caja (PILA)"><input value={form.codigoccf ?? ''} onChange={(e) => setForm({ ...form, codigoccf: e.target.value })} style={inputStyle} placeholder="Ej. CCF35" maxLength={6} /></Field>
            <Field label="Auxilio de transporte"><select value={form.auxiliotransporte === false ? 'no' : 'si'} onChange={(e) => setForm({ ...form, auxiliotransporte: e.target.value === 'si' })} style={inputStyle}><option value="si">Sí (hasta 2 SMMLV)</option><option value="no">No</option></select></Field>
          </Grid>
          <h4 style={{ margin: '14px 0 6px', fontSize: 13 }}>Retención en la fuente (procedimiento 1)</h4>
          <Grid cols={4}>
            <Field label="Dependientes"><select value={form.dependientes ? 'si' : 'no'} onChange={(e) => setForm({ ...form, dependientes: e.target.value === 'si' })} style={inputStyle}><option value="no">No</option><option value="si">Sí (10 %, máx. 32 UVT)</option></select></Field>
            <Field label="Intereses de vivienda (mes)"><input type="number" min={0} value={form.interesesvivienda ?? 0} onChange={(e) => setForm({ ...form, interesesvivienda: e.target.value })} style={inputStyle} /></Field>
            <Field label="Medicina prepagada (mes)"><input type="number" min={0} value={form.medicinaprepagada ?? 0} onChange={(e) => setForm({ ...form, medicinaprepagada: e.target.value })} style={inputStyle} /></Field>
            <Field label="Exento de retención"><select value={form.exentoretencion ? 'si' : 'no'} onChange={(e) => setForm({ ...form, exentoretencion: e.target.value === 'si' })} style={inputStyle}><option value="no">No</option><option value="si">Sí</option></select></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!form.tienedatos || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
          </div>
        </Modal>
      )}
      {hist && <HistoriaLaboral idtercero={hist} onClose={() => setHist(null)} />}
    </>
  );
}

function HistoriaLaboral({ idtercero, onClose }: { idtercero: number; onClose: () => void }) {
  const q = useQuery({ queryKey: ['cont', 'nomina', 'historia', idtercero], queryFn: () => cont.get<any>(`/nominas/personal/${idtercero}/historia`) });
  const h = q.data;
  const imprimir = () => {
    if (!h) return;
    imprimirDocumento(`Historia laboral ${h.empleado.nombre}`, `
      <h1>Historia laboral · ${escHtml(h.empleado.nombre)}</h1>
      <div class="muted">CC ${escHtml(h.empleado.documento)} · ${escHtml(h.empleado.cargo ?? '')} · ingreso ${escHtml(h.empleado.fechaingreso?.slice(0, 10) ?? '')}${h.empleado.fecharetiro ? ` · retiro ${escHtml(h.empleado.fecharetiro.slice(0, 10))}` : ''}</div>
      <h2>Nóminas</h2>${tablaHtml([{ t: 'Período' }, { t: 'Días', r: true }, { t: 'Salario', r: true }, { t: 'Devengado', r: true }, { t: 'Deducciones', r: true }, { t: 'Neto', r: true }, { t: 'Novedades' }],
        h.nominas.map((n: any) => [n.periodo, n.dias ?? '', money(n.salario), money(n.devengado), money(n.deducciones), money(n.neto), n.novedades.map((x: any) => x.nombre).join(', ')]), ['Total', '', '', money(h.totales.devengado), '', money(h.totales.neto), ''])}
      <h2>Liquidaciones</h2>${tablaHtml([{ t: 'Tipo' }, { t: 'Corte' }, { t: 'Días', r: true }, { t: 'Valor', r: true }, { t: 'Estado' }], h.liquidaciones.map((l: any) => [l.tipo, l.fechacorte.slice(0, 10), l.dias, money(l.valor), l.estado]))}
      <h2>Préstamos y libranzas</h2>${tablaHtml([{ t: 'Tipo' }, { t: 'Descripción' }, { t: 'Valor', r: true }, { t: 'Saldo', r: true }, { t: 'Estado' }], h.prestamos.map((p: any) => [p.tipo, p.descripcion, money(p.valor), money(p.saldo), p.estado]))}
      ${h.vacaciones ? `<p>Vacaciones: ${h.vacaciones.causados} día(s) causados, ${h.vacaciones.disfrutados} disfrutados, ${h.vacaciones.liquidados} pagados en dinero, <b>${h.vacaciones.pendientes} pendientes</b>.</p>` : ''}`);
  };
  return (
    <Modal titulo={h ? `Historia laboral · ${h.empleado.nombre}` : 'Historia laboral'} onClose={onClose} ancho={1000}>
      {!h ? <p>Cargando…</p> : <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 12 }}>
          <Kpi label="Nóminas" valor={h.nominas.length} />
          <Kpi label="Devengado total" valor={money(h.totales.devengado)} />
          <Kpi label="Vacaciones pendientes" valor={h.vacaciones ? `${h.vacaciones.pendientes} días` : '—'} />
          <Kpi label="Préstamos activos" valor={money(h.prestamos.filter((p: any) => p.estado === 'ACTIVO').reduce((a: number, p: any) => a + p.saldo, 0))} />
        </div>
        <Tabla filas={h.nominas} clave={(n: any) => n.idnomina} vacio="Sin nóminas" columnas={[
          { label: 'Período', render: (n: any) => n.periodo }, { label: 'Días', align: 'right', render: (n: any) => n.dias ?? '' },
          { label: 'Devengado', align: 'right', render: (n: any) => money(n.devengado) }, { label: 'Neto', align: 'right', render: (n: any) => money(n.neto) },
          { label: 'Novedades', render: (n: any) => n.novedades.map((x: any) => x.nombre).join(', ') || '—' },
          { label: 'Estado', render: (n: any) => <Badge tone={n.estado === 'CAUSADA' ? 'green' : 'amber'}>{n.estado}</Badge> },
        ]} />
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}><Btn icon="print" onClick={imprimir}>Imprimir</Btn></div>
      </>}
    </Modal>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Préstamos, libranzas y embargos
// ════════════════════════════════════════════════════════════════════════════
export function PrestamosNominaPanel() {
  const m = useMensaje();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cont', 'nomina', 'prestamos'], queryFn: () => cont.get<any[]>('/nominas/prestamos') });
  const [form, setForm] = useState<any | null>(null);
  const invalidar = () => qc.invalidateQueries({ queryKey: ['cont'] });
  const guardar = useMutation({
    mutationFn: () => cont.post('/nominas/prestamos', { ...form, idtercero: form.empleado?.idtercero, identidad: form.entidad?.idtercero, valor: Number(form.valor), cuotas: Number(form.cuotas), valorcuota: form.valorcuota ? Number(form.valorcuota) : undefined }),
    onSuccess: () => { m.ok('Registrado'); setForm(null); invalidar(); }, onError: (e) => m.err(e),
  });
  const anular = useMutation({ mutationFn: ({ id, motivo }: any) => cont.patch(`/nominas/prestamos/${id}/anular`, { motivo }), onSuccess: () => { m.ok('Anulado'); invalidar(); }, onError: (e) => m.err(e) });
  const filas = q.data ?? [];
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 12 }}>
        <Kpi label="Préstamos activos" valor={filas.filter((p) => p.estado === 'ACTIVO').length} />
        <Kpi label="Saldo por descontar" valor={money(filas.filter((p) => p.estado === 'ACTIVO').reduce((a, p) => a + Number(p.saldo), 0))} />
        <Kpi label="Pagados" valor={filas.filter((p) => p.estado === 'PAGADO').length} />
      </div>
      <Card>
        <CardHeader icon="request_quote" title="Préstamos, libranzas y embargos">
          <Btn icon="add" onClick={() => setForm({ tipo: 'PRESTAMO', fecha: hoyCO(), cuotas: 1, descripcion: '' })}>Nuevo</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>La cuota se descuenta en cada nómina con el botón <b>Traer cuotas de préstamos</b>. El saldo baja solo cuando la nómina se causa; si la nómina se anula, el saldo vuelve.</p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(p: any) => p.idprestamo} vacio="Sin préstamos" columnas={[
          { label: 'Empleado', render: (p: any) => p.empleado },
          { label: 'Tipo', render: (p: any) => <Badge tone={p.tipo === 'PRESTAMO' ? 'blue' : p.tipo === 'LIBRANZA' ? 'amber' : 'red'}>{p.tipo}</Badge> },
          { label: 'Descripción', render: (p: any) => `${p.descripcion}${p.entidad ? ` · ${p.entidad}` : ''}` },
          { label: 'Valor', align: 'right', render: (p: any) => money(p.valor) },
          { label: 'Cuota', align: 'right', render: (p: any) => `${money(p.valorcuota)} × ${p.cuotas}` },
          { label: 'Pagadas', align: 'right', render: (p: any) => p.cuotaspagadas },
          { label: 'Saldo', align: 'right', render: (p: any) => <b>{money(p.saldo)}</b> },
          { label: 'Estado', render: (p: any) => <Badge tone={p.estado === 'ACTIVO' ? 'green' : p.estado === 'PAGADO' ? 'gray' : 'red'}>{p.estado}</Badge> },
          { label: '', render: (p: any) => p.estado === 'ACTIVO' && !p.cuotaspagadas ? <Btn small variant="ghost" icon="block" title="Anular" onClick={() => { const mo = pedirMotivo('anular el préstamo'); if (mo) anular.mutate({ id: p.idprestamo, motivo: mo }); }} /> : null },
        ]} />
      </Card>
      {form && (
        <Modal titulo="Nuevo préstamo / libranza / embargo" onClose={() => setForm(null)} ancho={760}>
          <Grid cols={3}>
            <Field label="Tipo" required><select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} style={inputStyle}><option value="PRESTAMO">Préstamo de la empresa</option><option value="LIBRANZA">Libranza (banco/cooperativa)</option><option value="EMBARGO">Embargo judicial</option></select></Field>
            <Field label="Empleado" required><TerceroPicker value={form.empleado ?? null} onChange={(t) => setForm({ ...form, empleado: t })} placeholder="Buscar empleado…" /></Field>
            {form.tipo !== 'PRESTAMO' && <Field label={form.tipo === 'EMBARGO' ? 'Juzgado / beneficiario' : 'Entidad'}><TerceroPicker value={form.entidad ?? null} onChange={(t) => setForm({ ...form, entidad: t })} /></Field>}
            <Field label="Descripción" required><input value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} style={inputStyle} /></Field>
            <Field label="Fecha" required><input type="date" value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor total" required><input type="number" min={0} value={form.valor ?? ''} onChange={(e) => setForm({ ...form, valor: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cuotas" required><input type="number" min={1} max={360} value={form.cuotas} onChange={(e) => setForm({ ...form, cuotas: e.target.value })} style={inputStyle} /></Field>
            <Field label="Valor de la cuota"><input type="number" min={0} value={form.valorcuota ?? ''} onChange={(e) => setForm({ ...form, valorcuota: e.target.value })} style={inputStyle} placeholder={form.valor && form.cuotas ? money(Number(form.valor) / Number(form.cuotas)) : 'Valor / cuotas'} /></Field>
          </Grid>
          {form.tipo === 'PRESTAMO' && (
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: 12.5 }}><input type="checkbox" checked={!!form.contabilizardesembolso} onChange={(e) => setForm({ ...form, contabilizardesembolso: e.target.checked })} /> Contabilizar el desembolso ahora (débito 13659510 préstamos a empleados)</label>
              {form.contabilizardesembolso && <div style={{ marginTop: 6, maxWidth: 380 }}><Field label="Sale de (caja o banco)"><CuentaSelect value={form.idcuentadesembolso ?? null} onChange={(c) => setForm({ ...form, idcuentadesembolso: c?.idcuenta })} filtro={(c) => c.codigo.startsWith('11')} /></Field></div>}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!form.empleado || !form.descripcion || !(Number(form.valor) > 0) || (form.contabilizardesembolso && !form.idcuentadesembolso) || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
          </div>
        </Modal>
      )}
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Control de asistencia (biométrico, tarjeta, QR o manual)
// ════════════════════════════════════════════════════════════════════════════
export function AsistenciaNominaPanel() {
  const m = useMensaje();
  const qc = useQueryClient();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [vista, setVista] = useState<'horas' | 'marcas'>('horas');
  const horas = useQuery({ queryKey: ['cont', 'nomina', 'horas', desde, hasta], queryFn: () => cont.get<any[]>('/nominas/marcaciones/horas', { desde, hasta }) });
  const marcas = useQuery({ queryKey: ['cont', 'nomina', 'marcas', desde, hasta], queryFn: () => cont.get<any[]>('/nominas/marcaciones', { desde, hasta }), enabled: vista === 'marcas' });
  const [form, setForm] = useState<any | null>(null);
  const invalidar = () => qc.invalidateQueries({ queryKey: ['cont', 'nomina'] });
  const registrar = useMutation({
    mutationFn: () => cont.post('/nominas/marcaciones', { idtercero: form.empleado?.idtercero, codigo: form.empleado ? undefined : form.codigo, fechahora: form.fechahora, tipo: form.tipo || undefined, medio: 'MANUAL', observacion: form.observacion }),
    onSuccess: (r: any) => { m.ok(r.registradas ? 'Marcación registrada' : 'Ya existía'); setForm(null); invalidar(); }, onError: (e) => m.err(e),
  });
  const anular = useMutation({ mutationFn: (id: number) => cont.patch(`/nominas/marcaciones/${id}/anular`), onSuccess: () => { m.ok('Marcación anulada'); invalidar(); }, onError: (e) => m.err(e) });
  const [importar, setImportar] = useState<any | null>(null);
  const [verDisp, setVerDisp] = useState(false);
  const importarM = useMutation({
    mutationFn: () => cont.post('/nominas/marcaciones/importar', { contenido: importar.contenido, formato: importar.formato, medio: importar.medio, dispositivo: importar.archivo }),
    onSuccess: (r: any) => { m.ok(`${r.leidas} marca(s) leídas: ${r.registradas} nuevas, ${r.duplicadas} ya existían${r.totalRechazadas ? `, ${r.totalRechazadas} línea(s) no reconocidas` : ''}${r.errores.length ? `, ${r.errores.length} con error (${r.errores.slice(0, 2).map((e: any) => e.mensaje).join('; ')})` : ''}`); setImportar(null); invalidar(); },
    onError: (e) => m.err(e),
  });
  const leerArchivo = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 5_000_000) { m.err(new Error('Archivo demasiado grande (máx. 5 MB)')); return; }
    const r = new FileReader();
    r.onload = () => setImportar((x: any) => ({ ...x, contenido: String(r.result ?? ''), archivo: f.name }));
    r.readAsText(f);
  };
  const h = (v: number) => (v ? v.toLocaleString('es-CO', { maximumFractionDigits: 2 }) : '—');
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="fingerprint" title="Control de asistencia">
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ ...inputStyle, width: 150 }} aria-label="Desde" />
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ ...inputStyle, width: 150 }} aria-label="Hasta" />
          <select value={vista} onChange={(e) => setVista(e.target.value as any)} style={{ ...inputStyle, width: 170 }} aria-label="Vista"><option value="horas">Horas por empleado</option><option value="marcas">Marcaciones</option></select>
          <Btn variant="secondary" icon="upload_file" onClick={() => setImportar({ formato: 'AUTO', medio: 'BIOMETRICO', contenido: '', archivo: '' })}>Importar archivo</Btn>
          <Btn variant="secondary" icon="router" onClick={() => setVerDisp(true)}>Lectores</Btn>
          <Btn icon="add" onClick={() => setForm({ fechahora: `${hoyCO()}T07:00`, tipo: '' })}>Marcación manual</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>Los lectores biométricos, de tarjeta o QR envían las marcas a <code>POST /api/contabilidad/nominas/marcaciones</code> con el código de marcación del empleado. Las horas se clasifican con la jornada diaria configurada; nocturno desde las 19 h; domingos y festivos de Colombia con recargo dominical. En la nómina, <b>Horas desde marcaciones</b> las convierte en novedades.</p>
        {vista === 'horas' ? (
          <Tabla cargando={horas.isLoading} filas={horas.data ?? []} clave={(e: any) => e.idtercero} vacio="Sin marcaciones en el período" columnas={[
            { label: 'Empleado', render: (e: any) => e.empleado }, { label: 'Turnos', align: 'right', render: (e: any) => e.turnos },
            { label: 'Ordinarias', align: 'right', render: (e: any) => h(e.ordinarias) }, { label: 'Extra diurna', align: 'right', render: (e: any) => h(e.HED) },
            { label: 'Extra nocturna', align: 'right', render: (e: any) => h(e.HEN) }, { label: 'Rec. nocturno', align: 'right', render: (e: any) => h(e.RN) },
            { label: 'Rec. dominical', align: 'right', render: (e: any) => h(e.RDDF) }, { label: 'Rec. noct. dom.', align: 'right', render: (e: any) => h(e.RNDF) },
            { label: 'Extra dom. diurna', align: 'right', render: (e: any) => h(e.HEDDF) }, { label: 'Extra dom. noct.', align: 'right', render: (e: any) => h(e.HENDF) },
            { label: 'Sin pareja', render: (e: any) => e.marcasSinPareja.length ? <Badge tone="amber">{e.marcasSinPareja.length}</Badge> : '—' },
          ]} />
        ) : (
          <Tabla cargando={marcas.isLoading} filas={marcas.data ?? []} clave={(x: any) => x.idmarcacion} vacio="Sin marcaciones" columnas={[
            { label: 'Empleado', render: (x: any) => x.empleado }, { label: 'Fecha y hora', render: (x: any) => x.fechahoralocal.replace('T', ' ') },
            { label: 'Tipo', render: (x: any) => <Badge tone={x.tipo === 'ENTRADA' ? 'green' : 'blue'}>{x.tipo}</Badge> },
            { label: 'Medio', render: (x: any) => x.medio }, { label: 'Dispositivo', render: (x: any) => x.dispositivo ?? '—' },
            { label: 'Estado', render: (x: any) => x.anulada ? <Badge tone="red">Anulada</Badge> : <Badge tone="gray">Válida</Badge> },
            { label: '', render: (x: any) => !x.anulada ? <Btn small variant="ghost" icon="block" title="Anular" onClick={() => anular.mutate(x.idmarcacion)} /> : null },
          ]} />
        )}
      </Card>
      {importar && (
        <Modal titulo="Importar marcaciones del reloj" onClose={() => setImportar(null)} ancho={720}>
          <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Acepta el archivo de registros de los relojes ZKTeco y similares (<code>attlog.dat</code> o TXT: código, fecha y hora, verificación, estado 0 entrada / 1 salida) o un CSV <code>código;AAAA-MM-DD HH:MM;ENTRADA|SALIDA</code>. El código debe ser el <b>código de marcación</b> del empleado. Las marcas repetidas no se duplican.</p>
          <Grid cols={3}>
            <Field label="Archivo" required><input type="file" accept=".dat,.txt,.csv" onChange={(e) => leerArchivo(e.target.files?.[0])} style={inputStyle} /></Field>
            <Field label="Formato"><select value={importar.formato} onChange={(e) => setImportar({ ...importar, formato: e.target.value })} style={inputStyle}><option value="AUTO">Detectar</option><option value="ZKTECO">ZKTeco / tabulado</option><option value="CSV">CSV</option></select></Field>
            <Field label="Medio"><select value={importar.medio} onChange={(e) => setImportar({ ...importar, medio: e.target.value })} style={inputStyle}><option value="BIOMETRICO">Biométrico</option><option value="TARJETA">Tarjeta</option><option value="QR">QR</option></select></Field>
          </Grid>
          {importar.contenido && <pre style={{ maxHeight: 160, overflow: 'auto', background: '#f8fafc', padding: 8, fontSize: 11.5, marginTop: 10 }}>{importar.contenido.split(/\r?\n/).slice(0, 8).join('\n')}</pre>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Btn variant="secondary" onClick={() => setImportar(null)}>Cancelar</Btn>
            <Btn icon="upload" disabled={!importar.contenido || importarM.isPending} onClick={() => importarM.mutate()}>{importarM.isPending ? 'Importando…' : 'Importar'}</Btn>
          </div>
        </Modal>
      )}
      {verDisp && <DispositivosModal onClose={() => setVerDisp(false)} ok={m.ok} err={m.err} />}
      {form && (
        <Modal titulo="Marcación manual" onClose={() => setForm(null)} ancho={640}>
          <Grid cols={2}>
            <Field label="Empleado" required><TerceroPicker value={form.empleado ?? null} onChange={(t) => setForm({ ...form, empleado: t })} placeholder="Buscar empleado…" /></Field>
            <Field label="Fecha y hora" required><input type="datetime-local" value={form.fechahora} onChange={(e) => setForm({ ...form, fechahora: e.target.value })} style={inputStyle} /></Field>
            <Field label="Tipo"><select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} style={inputStyle}><option value="">Automático (alterna)</option><option value="ENTRADA">Entrada</option><option value="SALIDA">Salida</option></select></Field>
            <Field label="Observación"><input value={form.observacion ?? ''} onChange={(e) => setForm({ ...form, observacion: e.target.value })} style={inputStyle} /></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
            <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!form.empleado || !form.fechahora || registrar.isPending} onClick={() => registrar.mutate()}>Registrar</Btn>
          </div>
        </Modal>
      )}
    </>
  );
}

function DispositivosModal({ onClose, ok, err }: { onClose: () => void; ok: (t: string) => void; err: (e: unknown) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['cont', 'nomina', 'dispositivos'], queryFn: () => cont.get<any[]>('/nominas/dispositivos') });
  const [nuevo, setNuevo] = useState({ nombre: '', ubicacion: '' });
  const [llave, setLlave] = useState<any | null>(null);
  const crear = useMutation({ mutationFn: () => cont.post('/nominas/dispositivos', nuevo), onSuccess: (r: any) => { setLlave(r); setNuevo({ nombre: '', ubicacion: '' }); qc.invalidateQueries({ queryKey: ['cont', 'nomina', 'dispositivos'] }); }, onError: err });
  const regenerar = useMutation({ mutationFn: (id: number) => cont.post(`/nominas/dispositivos/${id}/llave`), onSuccess: (r: any) => { setLlave(r); qc.invalidateQueries({ queryKey: ['cont', 'nomina', 'dispositivos'] }); }, onError: err });
  const activar = useMutation({ mutationFn: ({ id, activo }: any) => cont.patch(`/nominas/dispositivos/${id}`, { activo }), onSuccess: () => { ok('Lector actualizado'); qc.invalidateQueries({ queryKey: ['cont', 'nomina', 'dispositivos'] }); }, onError: err });
  const url = `${window.location.origin.replace(/:\d+$/, '')}/api/contabilidad/dispositivos/marcaciones`;
  return (
    <Modal titulo="Lectores de asistencia (biométricos, tarjeta, QR)" onClose={onClose} ancho={880}>
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>Cada lector envía sus marcas con <code>POST {url}</code>, el encabezado <code>X-Dispositivo-Llave</code> y el cuerpo <code>{'{"marcaciones":[{"codigo":"B7","fechahora":"2026-12-01T06:00","tipo":"ENTRADA"}]}'}</code> (tipo opcional). No necesita usuario ni contraseña; la llave se puede regenerar o desactivar.</p>
      {llave && (
        <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8, padding: 10, marginBottom: 10, fontSize: 12.5 }}>
          <b>Llave de «{llave.nombre}»</b> (cópiela ahora, no se vuelve a mostrar):<br /><code style={{ userSelect: 'all', wordBreak: 'break-all' }}>{llave.llave}</code>
          <div style={{ marginTop: 6 }}><Btn small variant="secondary" icon="content_copy" onClick={() => { navigator.clipboard?.writeText(llave.llave); ok('Llave copiada'); }}>Copiar</Btn></div>
        </div>
      )}
      <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(d: any) => d.iddispositivo} vacio="Sin lectores registrados" columnas={[
        { label: 'Lector', render: (d: any) => d.nombre }, { label: 'Ubicación', render: (d: any) => d.ubicacion ?? '—' },
        { label: 'Llave', render: (d: any) => <code>{d.prefijo}…</code> }, { label: 'Marcas', align: 'right', render: (d: any) => d.marcaciones },
        { label: 'Último uso', render: (d: any) => d.ultimouso ? String(d.ultimouso).replace('T', ' ').slice(0, 16) : '—' },
        { label: 'Estado', render: (d: any) => <Badge tone={d.activo ? 'green' : 'red'}>{d.activo ? 'Activo' : 'Inactivo'}</Badge> },
        { label: '', render: (d: any) => (<div style={{ display: 'flex', gap: 4 }}>
          <Btn small variant="ghost" icon="key" title="Regenerar llave" onClick={() => { if (window.confirm('La llave actual deja de funcionar. ¿Regenerar?')) regenerar.mutate(d.iddispositivo); }} />
          <Btn small variant="ghost" icon={d.activo ? 'block' : 'check_circle'} title={d.activo ? 'Desactivar' : 'Activar'} onClick={() => activar.mutate({ id: d.iddispositivo, activo: !d.activo })} />
        </div>) },
      ]} />
      <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'flex-end' }}>
        <Field label="Nombre del lector" style={{ flex: 1 }}><input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} style={inputStyle} placeholder="Reloj terminal Pasto" /></Field>
        <Field label="Ubicación" style={{ flex: 1 }}><input value={nuevo.ubicacion} onChange={(e) => setNuevo({ ...nuevo, ubicacion: e.target.value })} style={inputStyle} /></Field>
        <Btn icon="add" disabled={!nuevo.nombre || crear.isPending} onClick={() => crear.mutate()}>Registrar lector</Btn>
      </div>
    </Modal>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Prestaciones sociales: prima, cesantías, intereses y vacaciones
// ════════════════════════════════════════════════════════════════════════════
export function PrestacionesNominaPanel() {
  const m = useMensaje();
  const qc = useQueryClient();
  const [tipo, setTipo] = useState('PRIMA');
  const [corte, setCorte] = useState(hoyCO());
  const [prev, setPrev] = useState<any | null>(null);
  const hist = useQuery({ queryKey: ['cont', 'nomina', 'liquidaciones'], queryFn: () => cont.get<any[]>('/nominas/liquidaciones') });
  const previsualizar = useMutation({ mutationFn: () => cont.post('/nominas/liquidaciones/prestaciones/previsualizar', { tipo, fechacorte: corte }), onSuccess: (r: any) => setPrev(r), onError: (e) => m.err(e) });
  const liquidar = useMutation({
    mutationFn: () => cont.post('/nominas/liquidaciones/prestaciones', { tipo, fechacorte: corte }),
    onSuccess: (r: any) => { m.ok(`${r.liquidaciones.length} liquidación(es) por ${money(r.total)} (${r.liquidaciones.map((x: any) => x.comprobante).join(', ')})`); setPrev(null); qc.invalidateQueries({ queryKey: ['cont'] }); },
    onError: (e) => m.err(e),
  });
  const anular = useMutation({ mutationFn: ({ id, motivo }: any) => cont.patch(`/nominas/liquidaciones/${id}/anular`, { motivo }), onSuccess: () => { m.ok('Liquidación anulada (comprobante reversado)'); qc.invalidateQueries({ queryKey: ['cont'] }); }, onError: (e) => m.err(e) });
  const ayuda: Record<string, string> = {
    PRIMA: 'Semestre en curso (ene–jun o jul–dic) hasta la fecha de corte, menos los días ya pagados. Base: salario + promedio de lo variable + auxilio de transporte.',
    CESANTIAS: 'Año en curso hasta la fecha de corte. Queda en 251010 para consignar al fondo (antes del 14 de febrero) o pagar.',
    INTERESES: '12 % anual sobre las cesantías del período. Se pagan al trabajador antes del 31 de enero.',
    VACACIONES: '15 días hábiles por año desde el ingreso, menos los disfrutados en nómina y los ya pagados. Esta opción las paga en dinero (compensación).',
  };
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="savings" title="Prestaciones sociales">
          <select value={tipo} onChange={(e) => { setTipo(e.target.value); setPrev(null); }} style={{ ...inputStyle, width: 220 }} aria-label="Prestación">{PRESTACIONES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          <input type="date" value={corte} onChange={(e) => { setCorte(e.target.value); setPrev(null); }} style={{ ...inputStyle, width: 160 }} aria-label="Fecha de corte" />
          <Btn icon="calculate" disabled={previsualizar.isPending} onClick={() => previsualizar.mutate()}>Calcular</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12, color: '#64748b' }}>{ayuda[tipo]} El comprobante LN debita la provisión del empleado hasta su saldo y el resto al gasto.</p>
        {prev && <>
          <Tabla filas={prev.empleados} clave={(e: any) => e.idtercero} vacio="Nada por liquidar a esa fecha" columnas={[
            { label: 'Empleado', render: (e: any) => e.nombre }, { label: 'Período', render: (e: any) => `${e.desde} a ${e.hasta}` },
            { label: 'Días', align: 'right', render: (e: any) => e.dias }, { label: 'Base', align: 'right', render: (e: any) => money(e.base) },
            { label: 'Valor', align: 'right', render: (e: any) => <b>{money(e.valor)}</b> },
          ]} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 20px' }}>
            <b>Total: {money(prev.total)}</b>
            <div style={{ display: 'flex', gap: 8 }}>
              <Btn variant="secondary" icon="download" onClick={() => exportarExcel(`${tipo.toLowerCase()}-${corte}`, [{ nombre: tipo, filas: prev.empleados.map((e: any) => ({ Documento: e.documento, Nombre: e.nombre, Desde: e.desde, Hasta: e.hasta, Días: e.dias, Base: e.base, Valor: e.valor })) }])}>Excel</Btn>
              <Btn variant="success" icon="task_alt" disabled={!prev.empleados.length || liquidar.isPending} onClick={() => { if (window.confirm(`¿Contabilizar ${prev.empleados.length} liquidación(es) por ${money(prev.total)}?`)) liquidar.mutate(); }}>Contabilizar</Btn>
            </div>
          </div>
        </>}
      </Card>
      <Card style={{ marginTop: 14 }}>
        <CardHeader icon="history" title="Liquidaciones registradas" />
        <Tabla cargando={hist.isLoading} filas={hist.data ?? []} clave={(l: any) => l.idliquidacion} vacio="Sin liquidaciones" columnas={[
          { label: 'Empleado', render: (l: any) => l.empleado }, { label: 'Tipo', render: (l: any) => l.tipo },
          { label: 'Corte', render: (l: any) => l.fechacorte.slice(0, 10) }, { label: 'Días', align: 'right', render: (l: any) => Number(l.dias) },
          { label: 'Valor', align: 'right', render: (l: any) => money(l.valor) }, { label: 'Comprobante', render: (l: any) => l.comprobante ?? '—' },
          { label: 'Estado', render: (l: any) => <Badge tone={l.estado === 'CONTABILIZADA' ? 'green' : 'red'}>{l.estado}</Badge> },
          { label: '', render: (l: any) => l.estado === 'CONTABILIZADA' ? <Btn small variant="ghost" icon="undo" title="Anular" onClick={() => { const mo = pedirMotivo('anular la liquidación'); if (mo) anular.mutate({ id: l.idliquidacion, motivo: mo }); }} /> : null },
        ]} />
      </Card>
    </>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Liquidación del contrato (retiro)
// ════════════════════════════════════════════════════════════════════════════
export function RetiroNominaPanel() {
  const m = useMensaje();
  const qc = useQueryClient();
  const [form, setForm] = useState<any>({ empleado: null, fecharetiro: hoyCO(), motivo: 'RENUNCIA', diasfaltantes: '', diasvacaciones: '', otrosdescuentos: '', descontarprestamos: true });
  const [prev, setPrev] = useState<any | null>(null);
  const body = () => ({ idtercero: form.empleado?.idtercero, fecharetiro: form.fecharetiro, motivo: form.motivo, diasfaltantes: Number(form.diasfaltantes || 0),
    diasvacaciones: form.diasvacaciones === '' ? undefined : Number(form.diasvacaciones), otrosdescuentos: Number(form.otrosdescuentos || 0), descontarprestamos: form.descontarprestamos });
  const previsualizar = useMutation({ mutationFn: () => cont.post('/nominas/liquidaciones/contrato/previsualizar', body()), onSuccess: (r: any) => setPrev(r), onError: (e) => m.err(e) });
  const liquidar = useMutation({ mutationFn: () => cont.post('/nominas/liquidaciones/contrato', body()), onSuccess: (r: any) => { m.ok(`Contrato liquidado (${r.comprobante}) · neto ${money(r.neto)}`); setPrev(null); qc.invalidateQueries({ queryKey: ['cont'] }); }, onError: (e) => m.err(e) });
  const imprimir = () => {
    if (!prev) return;
    const filas = [
      ['Prima de servicios', prev.prima?.dias ?? 0, money(prev.conceptos.prima)], ['Cesantías', prev.cesantias?.dias ?? 0, money(prev.conceptos.cesantias)],
      ['Intereses sobre cesantías', prev.intereses?.dias ?? 0, money(prev.conceptos.intereses)], ['Vacaciones (días hábiles)', prev.vacaciones?.dias ?? 0, money(prev.conceptos.vacaciones)],
      ['Indemnización', prev.indemnizacion.dias, money(prev.conceptos.indemnizacion)],
    ];
    imprimirDocumento(`Liquidación ${prev.emp.nombre}`, `
      <h1>Liquidación final del contrato de trabajo</h1>
      <p><b>${escHtml(prev.emp.nombre)}</b> · CC ${escHtml(prev.emp.documento)} · ${escHtml(prev.emp.cargo ?? '')}</p>
      <p class="muted">Ingreso ${escHtml(prev.emp.fechaingreso)} · retiro ${escHtml(prev.fecharetiro)} · ${prev.diasLaborados} días · contrato ${escHtml(prev.emp.tipocontrato.toLowerCase())} · ${escHtml(MOTIVOS[prev.motivo])}</p>
      <p class="muted">Salario ${money(prev.salario)} · promedio variable ${money(prev.promedioVariable)} · auxilio ${money(prev.auxTransporte)}</p>
      ${tablaHtml([{ t: 'Concepto' }, { t: 'Días', r: true }, { t: 'Valor', r: true }], filas, ['Total devengado', '', money(prev.devengado)])}
      ${tablaHtml([{ t: 'Descuentos' }, { t: 'Valor', r: true }], [['Saldo de préstamos', money(prev.descuentoPrestamos)], ['Otros descuentos', money(prev.otrosDescuentos)], ['Retención en la fuente indemnización (art. 401-3 E.T.)', money(prev.retencionIndemnizacion ?? 0)]])}
      <h2 style="text-align:right">Neto a pagar: ${money(prev.neto)}</h2>
      <p class="muted">${escHtml(prev.indemnizacion.regla)}</p>
      <p style="margin-top:50px">Firma del trabajador: ______________________ &nbsp;&nbsp; Firma del empleador: ______________________</p>`);
  };
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="logout" title="Liquidación del contrato" />
        <div style={{ padding: '0 20px 16px' }}>
          <Grid cols={4}>
            <Field label="Empleado" required><TerceroPicker value={form.empleado} onChange={(t) => { setForm({ ...form, empleado: t }); setPrev(null); }} placeholder="Buscar empleado…" /></Field>
            <Field label="Fecha de retiro" required><input type="date" value={form.fecharetiro} onChange={(e) => { setForm({ ...form, fecharetiro: e.target.value }); setPrev(null); }} style={inputStyle} /></Field>
            <Field label="Motivo" required><select value={form.motivo} onChange={(e) => { setForm({ ...form, motivo: e.target.value }); setPrev(null); }} style={inputStyle}>{Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            {form.motivo === 'SIN_JUSTA_CAUSA' && <Field label="Días que faltaban (fijo u obra)"><input type="number" min={0} value={form.diasfaltantes} onChange={(e) => setForm({ ...form, diasfaltantes: e.target.value })} style={inputStyle} /></Field>}
            <Field label="Días de vacaciones a pagar"><input type="number" min={0} value={form.diasvacaciones} onChange={(e) => setForm({ ...form, diasvacaciones: e.target.value })} style={inputStyle} placeholder="Todos los pendientes" /></Field>
            <Field label="Otros descuentos"><input type="number" min={0} value={form.otrosdescuentos} onChange={(e) => setForm({ ...form, otrosdescuentos: e.target.value })} style={inputStyle} /></Field>
            <Field label="Préstamos"><select value={form.descontarprestamos ? 'si' : 'no'} onChange={(e) => setForm({ ...form, descontarprestamos: e.target.value === 'si' })} style={inputStyle}><option value="si">Descontar el saldo</option><option value="no">No descontar</option></select></Field>
          </Grid>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
            <Btn icon="calculate" disabled={!form.empleado || previsualizar.isPending} onClick={() => previsualizar.mutate()}>Calcular</Btn>
          </div>
        </div>
        {prev && (
          <div style={{ padding: '0 20px 20px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 12 }}>
              <Kpi label="Días laborados" valor={prev.diasLaborados} />
              <Kpi label="Devengado" valor={money(prev.devengado)} />
              <Kpi label="Descuentos" valor={money(prev.descuentoPrestamos + prev.otrosDescuentos + (prev.retencionIndemnizacion ?? 0))} />
              <Kpi label="Neto a pagar" valor={money(prev.neto)} tono="#15803d" />
            </div>
            <Tabla filas={[
              { k: 'Prima de servicios', d: prev.prima?.dias ?? 0, v: prev.conceptos.prima, b: prev.prima?.base },
              { k: 'Cesantías', d: prev.cesantias?.dias ?? 0, v: prev.conceptos.cesantias, b: prev.cesantias?.base },
              { k: 'Intereses sobre cesantías', d: prev.intereses?.dias ?? 0, v: prev.conceptos.intereses, b: prev.intereses?.base },
              { k: 'Vacaciones (días hábiles)', d: prev.vacaciones?.dias ?? 0, v: prev.conceptos.vacaciones, b: prev.vacaciones?.base },
              { k: 'Indemnización', d: prev.indemnizacion.dias, v: prev.conceptos.indemnizacion, b: prev.salario },
            ]} clave={(x: any) => x.k} columnas={[
              { label: 'Concepto', render: (x: any) => x.k }, { label: 'Días', align: 'right', render: (x: any) => x.d },
              { label: 'Base', align: 'right', render: (x: any) => money(x.b ?? 0) }, { label: 'Valor', align: 'right', render: (x: any) => <b>{money(x.v)}</b> },
            ]} />
            <p style={{ fontSize: 12, color: '#64748b' }}>{prev.indemnizacion.regla}. {prev.nota}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Btn variant="secondary" icon="print" onClick={imprimir}>Imprimir</Btn>
              <Btn variant="success" icon="task_alt" disabled={liquidar.isPending} onClick={() => { if (window.confirm(`¿Liquidar el contrato de ${prev.emp.nombre} y registrar el retiro el ${prev.fecharetiro}?`)) liquidar.mutate(); }}>Contabilizar y retirar</Btn>
            </div>
          </div>
        )}
      </Card>
    </>
  );
}
