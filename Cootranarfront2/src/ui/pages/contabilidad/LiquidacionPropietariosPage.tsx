import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Layout } from '../../components/layout/Layout';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import {
  Alerta, Badge, BannerSoloLectura, Btn, Card, CardHeader, CuentaSelect, Field, FiltroFechas, Grid, Kpi, Modal, Tabla, Valor,
  Tabs, useCuentasMovimiento, usePermisosContables, useTabUrl, escHtml, exportarExcel, hoyCO, imprimirDocumento, inicioMes, inputStyle, money, pedirMotivo, tablaHtml, useMensaje,
} from './contUi';
import { CargosSocio, ConceptosCargo, Expresos, ProducidoAgencias, Traslados } from './ExtractoBusesPanels';
import { AportesSociales } from './AportesSociales';

/**
 * Extracto mensual de los buses de socios (liquidación a propietarios).
 *  - Ingresos: VH01 pasajes · VH09 encomiendas · VH10 expresos.
 *  - Descuentos: seguro por pasajero ($250 RCC + $250 RCE), administración 12 % pasajes y 10 % expresos,
 *    fondo de reposición 1 %, aporte a capital 3 %, fondo vehicular 2 %, fondo de accidentes 1 %.
 *  - Cargos al socio (combustible, taller, conduces, anticipos, nómina…), saldo en rojo anterior e interés.
 *  - Neto a pagar al propietario o nuevo saldo en rojo.
 */
const TIPOS: Record<string, string> = { PORCENTAJE: '% de la base', VALOR_PASAJERO: 'Valor por pasajero', VALOR_VIAJE: 'Valor por viaje', VALOR_FIJO: 'Valor fijo por liquidación' };
const FUENTES: Record<string, string> = { PASAJES: 'Pasajes (VH01)', ENCOMIENDAS: 'Encomiendas (VH09)', EXPRESOS: 'Expresos (VH10)' };
const etiquetaDesc = (d: any) => `${d.nombre}${d.tipo === 'PORCENTAJE' ? ` ${Number(d.tasa)} %` : d.tipo === 'VALOR_PASAJERO' ? ` × ${Number(d.base)} pasajeros` : d.tipo === 'VALOR_VIAJE' ? ` × ${Number(d.base)} viajes` : ''}`;

// Cada función del extracto tiene su propia página (sección «Extractos de buses» del menú).
export const LiquidacionPropietariosPage = () => <Layout><Liquidaciones /></Layout>;
export const CargosSocioPage = () => <Layout><CargosSocio /></Layout>;
export const ExpresosPage = () => <Layout><Expresos /></Layout>;
export const TrasladosRecaudoPage = () => <Layout><Traslados /></Layout>;
export const ProducidoAgenciasPage = () => <Layout><ProducidoAgencias /></Layout>;
export const ExtractosSociosPage = () => {
  const [tab, setTab] = useTabUrl<'extractos' | 'aportes'>('extractos', ['extractos', 'aportes']);
  return (
    <Layout>
      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'extractos', label: 'Extractos de socios', icon: 'description' },
        { id: 'aportes', label: 'Aportes sociales', icon: 'savings' },
      ]} />
      {tab === 'extractos' ? <Extractos /> : <AportesSociales />}
    </Layout>
  );
};
export const VehiculosSociosPage = () => <Layout><Vehiculos /></Layout>;
export const ConceptosExtractoPage = () => <Layout><Conceptos /></Layout>;

/** Formato numérico tipo extracto oficial Cootranar: 535,443,200.00 */
const numExtracto = (v: unknown) => {
  const n = Number(v) || 0;
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const ddmm = (f: unknown) => {
  const s = String(f ?? '').slice(0, 10);
  const p = s.split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}` : s;
};

const periodoMMYYYY = (f: unknown) => {
  const s = String(f ?? '').slice(0, 10);
  const p = s.split('-');
  return p.length === 3 ? `${p[1]}/${p[0]}` : s;
};

interface FilaExtracto {
  planilla: string;
  fecha: string;
  doc: string;
  agencia: string;
  descripcion: string;
  psj: number;
  ingreso: number;
  egreso: number;
}

interface BloqueExtracto {
  codigo: string;
  titulo: string;
  filas: FilaExtracto[];
}

function imprimirLiquidacion(l: any) {
  const empresaNombre = String(l.empresa?.razonsocial ?? 'COOTRANAR LTDA.').toUpperCase();
  const nitBase = String(l.empresa?.nit ?? '891200280');
  const nitTxt = l.empresa?.dv !== null && l.empresa?.dv !== undefined && !nitBase.includes('-') ? `${nitBase}-${l.empresa.dv}` : nitBase;
  const fechaCorte = ddmm(l.hasta ?? l.fecha);
  const periodo = periodoMMYYYY(l.desde ?? l.fecha);
  const comprobante = l.comprobante || `LQ-${l.idliquidacion}`;

  // Saldo inicial: saldo anterior (en BD: >0 es saldo en rojo a cargo del socio, <0 es saldo a favor)
  const saldoAnteriorRaw = -Number(l.saldoanterior ?? 0);
  const giro = l.estado === 'PAGADA' ? -Math.abs(Number(l.neto ?? 0)) : 0;

  // 1. Armar bloques por sección igual al extracto oficial Cootranar
  const bloques: BloqueExtracto[] = [];
  const recaudos: any[] = l.recaudos ?? [];
  const pasajesRec = recaudos.filter((r) => (r.fuente ?? 'PASAJES') === 'PASAJES');
  const expresosRec = recaudos.filter((r) => r.fuente === 'EXPRESOS');

  // VH07 · 01-PASAJES
  if (pasajesRec.length) {
    bloques.push({
      codigo: 'VH07',
      titulo: '01-PASAJES',
      filas: pasajesRec.map((r) => {
        const val = Number(r.valor ?? 0);
        return {
          planilla: r.planilla || r.comprobante || comprobante,
          fecha: ddmm(r.fecha),
          doc: r.doc || '',
          agencia: String(r.agencia || 'PASTO').toUpperCase(),
          descripcion: String(r.descripcion || r.detalle || 'T VEHICULO').toUpperCase(),
          psj: Number(r.psj ?? 0),
          ingreso: val >= 0 ? val : 0,
          egreso: val < 0 ? Math.abs(val) : 0,
        };
      }),
    });
  } else if (Number(l.totalpasajes ?? l.totalrecaudado ?? 0) > 0) {
    bloques.push({
      codigo: 'VH07',
      titulo: '01-PASAJES',
      filas: [{
        planilla: comprobante,
        fecha: fechaCorte,
        doc: '',
        agencia: 'PASTO',
        descripcion: 'PRODUCIDO DE PASAJES',
        psj: Number(l.pasajeros ?? 0),
        ingreso: Number(l.totalpasajes ?? l.totalrecaudado ?? 0),
        egreso: 0,
      }],
    });
  }

  // VH09 · 02-ENCOMIENDAS
  const encomiendas: any[] = l.encomiendas ?? [];
  if (encomiendas.length) {
    bloques.push({
      codigo: 'VH09',
      titulo: '02-ENCOMIENDAS',
      filas: encomiendas.map((e) => ({
        planilla: e.referenciaencomienda || comprobante,
        fecha: ddmm(e.fecha ?? l.hasta),
        doc: '0',
        agencia: String(e.agencia || 'PASTO').toUpperCase(),
        descripcion: `ENCOMIENDA ${e.referenciaencomienda || ''}`.trim().toUpperCase(),
        psj: 1,
        ingreso: Number(e.valor ?? 0),
        egreso: 0,
      })),
    });
  } else if (Number(l.totalencomiendas ?? 0) > 0) {
    bloques.push({
      codigo: 'VH09',
      titulo: '02-ENCOMIENDAS',
      filas: [{
        planilla: comprobante,
        fecha: fechaCorte,
        doc: '0',
        agencia: 'PASTO',
        descripcion: 'ENCOMIENDAS DESPACHADAS',
        psj: 0,
        ingreso: Number(l.totalencomiendas),
        egreso: 0,
      }],
    });
  }

  // VH10 · 03-EXPRESOS
  if (expresosRec.length) {
    bloques.push({
      codigo: 'VH10',
      titulo: '03-EXPRESOS',
      filas: expresosRec.map((r) => ({
        planilla: r.planilla || r.comprobante || comprobante,
        fecha: ddmm(r.fecha),
        doc: r.doc || '',
        agencia: String(r.agencia || 'PASTO').toUpperCase(),
        descripcion: String(r.descripcion || 'V VEHICULO EXPRESOS').toUpperCase(),
        psj: Number(r.psj ?? 0),
        ingreso: Number(r.valor ?? 0) >= 0 ? Number(r.valor ?? 0) : 0,
        egreso: Number(r.valor ?? 0) < 0 ? Math.abs(Number(r.valor ?? 0)) : 0,
      })),
    });
  } else if (Number(l.totalexpresos ?? 0) > 0) {
    bloques.push({
      codigo: 'VH10',
      titulo: '03-EXPRESOS',
      filas: [{
        planilla: comprobante,
        fecha: fechaCorte,
        doc: '',
        agencia: 'PASTO',
        descripcion: 'V VEHICULO EXPRESOS',
        psj: 0,
        ingreso: Number(l.totalexpresos),
        egreso: 0,
      }],
    });
  }

  // Descuentos del extracto (E40 Cuota Admon, E01 Fondo Reposición, E02 Aporte Capital, E06 Fondo Accidentes, E07 Fondo Vehicular, etc.)
  const det: any[] = l.detalle ?? [];
  const descuentos = det.filter((d) => (d.grupo ?? 'DESCUENTO') === 'DESCUENTO');
  for (const d of descuentos) {
    const cod = String(d.codigoconcepto || d.codigocuenta || 'DESC').toUpperCase();
    const nom = String(d.nombre || 'DESCUENTO').toUpperCase();
    const esAdmonPasajes = /ADMON|ADMIN/i.test(nom) && !/EXPRESO|ENCOM|REMESA/i.test(nom) && (l.resumen?.agencias?.length > 0);
    if (esAdmonPasajes) {
      const tasa = Number(d.tasa || 0) / 100;
      const ags: any[] = l.resumen.agencias;
      let asignado = 0;
      const filasAg: FilaExtracto[] = ags.map((a: any, idx: number) => {
        const val = idx === ags.length - 1
          ? Math.round((Number(d.valor) - asignado) * 100) / 100
          : Math.round(Number(a.valor) * tasa * 100) / 100;
        asignado += val;
        return {
          planilla: comprobante,
          fecha: fechaCorte,
          doc: '',
          agencia: String(a.agencia || 'PASTO').toUpperCase(),
          descripcion: `CTA ADMIN TIQUETES Sobre $${Number(a.valor).toLocaleString('en-US')}`,
          psj: 0,
          ingreso: 0,
          egreso: Math.max(0, val),
        };
      });
      bloques.push({ codigo: cod, titulo: `${cod}-${nom}`, filas: filasAg });
    } else {
      bloques.push({
        codigo: cod,
        titulo: `${cod}-${nom}`,
        filas: [{
          planilla: comprobante,
          fecha: fechaCorte,
          doc: '',
          agencia: 'PASTO',
          descripcion: `${etiquetaDesc(d)}${d.tipo === 'PORCENTAJE' ? ` Sobre $${Number(d.base).toLocaleString('en-US')}` : ''}`.toUpperCase(),
          psj: 0,
          ingreso: 0,
          egreso: Number(d.valor ?? 0),
        }],
      });
    }
  }

  // Interés de mora sobre saldo rojo (E08)
  if (Number(l.interesmora ?? 0) > 0) {
    bloques.push({
      codigo: 'E08',
      titulo: `E08-INTERES SALDO ROJO ${l.resumen?.tasaMora ?? ''}%`.trim(),
      filas: [{
        planilla: comprobante,
        fecha: fechaCorte,
        doc: '',
        agencia: 'PASTO',
        descripcion: `INTERES SALDO ROJO ${l.resumen?.tasaMora ?? ''}% Sobre $${Number(l.saldoanterior ?? 0).toLocaleString('en-US')}`,
        psj: 0,
        ingreso: 0,
        egreso: Number(l.interesmora),
      }],
    });
  }

  // Cargos y abonos al socio agrupados por concepto (E12 Combustible, E13 Accesorios, E14 Anticipo, E34-E39 Nómina, CONDU, ANTV, etc.)
  const cargosDet: any[] = l.cargosDetalle ?? [];
  if (cargosDet.length) {
    const porConcepto = new Map<string, BloqueExtracto>();
    for (const c of cargosDet) {
      const cod = String(c.codigoconcepto || 'CARGO').toUpperCase();
      const nom = String(c.nombreconcepto || 'CARGOS AL SOCIO').toUpperCase();
      const clave = `${cod}||${nom}`;
      if (!porConcepto.has(clave)) {
        porConcepto.set(clave, { codigo: cod, titulo: `${cod}-${nom}`, filas: [] });
      }
      const esAbono = String(c.naturaleza || 'CARGO').toUpperCase() === 'ABONO';
      const val = Number(c.valor ?? 0);
      porConcepto.get(clave)!.filas.push({
        planilla: String(c.planilla || comprobante),
        fecha: ddmm(c.fecha ?? l.hasta),
        doc: String(c.numero || c.referencia || ''),
        agencia: 'PASTO',
        descripcion: String(c.descripcion || nom).toUpperCase(),
        psj: 0,
        ingreso: esAbono ? val : 0,
        egreso: esAbono ? 0 : val,
      });
    }
    for (const b of porConcepto.values()) bloques.push(b);
  } else {
    const cargosResumen = det.filter((d) => (d.grupo ?? 'DESCUENTO') === 'CARGO');
    for (const c of cargosResumen) {
      const cod = String(c.codigoconcepto || 'CARGO').toUpperCase();
      const nom = String(c.nombre || 'CARGO').toUpperCase();
      const val = Number(c.valor ?? 0);
      bloques.push({
        codigo: cod,
        titulo: `${cod}-${nom}`,
        filas: [{
          planilla: comprobante,
          fecha: fechaCorte,
          doc: '',
          agencia: 'PASTO',
          descripcion: nom,
          psj: 0,
          ingreso: val < 0 ? Math.abs(val) : 0,
          egreso: val >= 0 ? val : 0,
        }],
      });
    }
  }

  // 2. Calcular saldo acumulado línea a línea y totales generales
  let saldoCorrido = saldoAnteriorRaw;
  let totalIngresos = 0;
  let totalEgresos = 0;

  const htmlBloques = bloques.map((b) => {
    let subIng = 0;
    let subEgr = 0;
    const filasHtml = b.filas.map((f) => {
      subIng += f.ingreso;
      subEgr += f.egreso;
      totalIngresos += f.ingreso;
      totalEgresos += f.egreso;
      saldoCorrido = Math.round((saldoCorrido + f.ingreso - f.egreso) * 100) / 100;
      return `<tr>
        <td class="col-planilla">${escHtml(f.planilla)}</td>
        <td class="col-fecha">${escHtml(f.fecha)}</td>
        <td class="col-doc">${escHtml(f.doc)}</td>
        <td class="col-agencia">${escHtml(f.agencia)}</td>
        <td class="col-desc">${escHtml(f.descripcion)}</td>
        <td class="col-psj r">${f.psj}</td>
        <td class="col-num r">${numExtracto(f.ingreso)}</td>
        <td class="col-num r">${numExtracto(f.egreso)}</td>
        <td class="col-saldo r">${numExtracto(saldoCorrido)}</td>
      </tr>`;
    }).join('');

    return `
      <table class="ext-table">
        <thead>
          <tr>
            <th class="col-planilla">Planilla</th>
            <th class="col-fecha">Fecha</th>
            <th class="col-doc">Doc.</th>
            <th class="col-agencia">Agencia</th>
            <th class="col-desc">Descripción</th>
            <th class="col-psj r">Psj</th>
            <th class="col-num r">Ingresos</th>
            <th class="col-num r">Egresos</th>
            <th class="col-saldo r">SALDO</th>
          </tr>
        </thead>
        <tbody>${filasHtml}</tbody>
        <tfoot>
          <tr class="sub-row">
            <td colspan="2" class="sub-code">${escHtml(b.codigo)}</td>
            <td colspan="4" class="sub-title r">${escHtml(b.titulo)}</td>
            <td class="r">${numExtracto(subIng)}</td>
            <td class="r">${numExtracto(subEgr)}</td>
            <td class="r">${numExtracto(saldoCorrido)}</td>
          </tr>
        </tfoot>
      </table>`;
  }).join('');

  // 3. Abrir ventana imprimible / Guardar como PDF con el diseño exacto del Extracto Cootranar
  const w = window.open('', '_blank', 'width=980,height=920');
  if (!w) { window.alert('Permite las ventanas emergentes para descargar/imprimir el extracto.'); return; }
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
    <title>Extracto Vehículo ${escHtml(l.numeromovil)} - ${escHtml(periodo)}</title>
    <style>
      @page { size: letter portrait; margin: 12mm 10mm 14mm 10mm; }
      * { box-sizing: border-box; }
      body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: 0; padding: 14px; font-size: 9.5px; line-height: 1.25; }
      .toolbar { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 10px; }
      .toolbar button { padding: 6px 12px; border: 1px solid #0D3B8E; background: #0D3B8E; color: #fff; border-radius: 6px; font-size: 12px; cursor: pointer; font-weight: 700; }
      @media print { .toolbar { display: none; } body { padding: 0; } }
      .hdr { margin-bottom: 8px; }
      .hdr-company { font-size: 13px; font-weight: 800; letter-spacing: 0.02em; }
      .hdr-nit { font-size: 10.5px; font-weight: 700; margin-bottom: 4px; }
      .hdr-line { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; font-size: 10px; font-weight: 700; margin-top: 2px; }
      .hdr-line .val { font-weight: 800; }
      .hdr-under { border-bottom: 1px solid #000; padding-bottom: 1px; }
      table.ext-table { width: 100%; border-collapse: collapse; margin-bottom: 10px; table-layout: fixed; }
      table.ext-table thead th { text-align: left; font-weight: 400; font-size: 9px; padding: 3px 3px 4px; border-bottom: 0.5px solid #999; }
      table.ext-table tbody td { padding: 1.8px 3px; font-size: 8.6px; vertical-align: top; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .r { text-align: right !important; font-variant-numeric: tabular-nums; }
      .col-planilla { width: 12%; }
      .col-fecha { width: 5.5%; }
      .col-doc { width: 14%; }
      .col-agencia { width: 9%; }
      .col-desc { width: 25.5%; }
      .col-psj { width: 4%; }
      .col-num { width: 9.5%; }
      .col-saldo { width: 11%; }
      .sub-row td { padding: 7px 3px 5px; font-weight: 800; font-size: 9.5px; border-top: 0.8px solid #000; }
      .sub-code { padding-left: 16px !important; }
      .sub-title { padding-right: 12px !important; }
      .totales-bar { display: flex; justify-content: flex-end; align-items: baseline; gap: 16px; border-top: 1.4px solid #000; padding-top: 7px; margin-top: 10px; font-size: 10px; font-weight: 800; font-variant-numeric: tabular-nums; }
      .totales-bar .lbl { margin-right: 28px; }
      .totales-bar .cell { min-width: 82px; text-align: right; }
      .pie { margin-top: 14px; font-size: 8.5px; color: #333; display: flex; justify-content: space-between; }
    </style>
  </head><body>
    <div class="toolbar">
      <button type="button" onclick="window.print()">Imprimir / Guardar PDF</button>
    </div>
    <div class="hdr">
      <div class="hdr-company">${escHtml(empresaNombre)}</div>
      <div class="hdr-nit">NIT. ${escHtml(nitTxt)}</div>
      <div class="hdr-line">
        <span>EXTRACTO DE CUENTA DEL VEHICULO No. &nbsp;<span class="val">${escHtml(l.numeromovil)}</span></span>
        <span>PLACA: &nbsp;<span class="val">${escHtml(l.placa)}</span></span>
        <span>PERIODO: &nbsp;<span class="val">${escHtml(periodo)}</span></span>
        <span>Liq. &nbsp;<span class="val">${escHtml(l.idliquidacion)}</span></span>
      </div>
      <div class="hdr-line">
        <span>Id. Propietario &nbsp;&nbsp;<span class="val">${escHtml(l.documento)} &nbsp; ${escHtml(String(l.propietario || '').toUpperCase())}</span></span>
        <span>S. Anterior: &nbsp;<span class="val hdr-under">${numExtracto(saldoAnteriorRaw)}</span></span>
        <span>Giro: &nbsp;<span class="val hdr-under">${numExtracto(giro)}</span></span>
      </div>
    </div>

    ${htmlBloques}

    <div class="totales-bar">
      <span class="lbl">TOTALES</span>
      <span class="cell">${numExtracto(totalIngresos)}</span>
      <span class="cell">${numExtracto(totalEgresos)}</span>
      <span class="cell">${numExtracto(saldoCorrido)}</span>
    </div>

    <div class="pie">
      <span>Período: ${escHtml(String(l.desde).slice(0, 10))} a ${escHtml(String(l.hasta).slice(0, 10))} · Comprobante: ${escHtml(comprobante)} · Estado: ${escHtml(l.estado)}${l.estado === 'PAGADA' && l.comprobantepago ? ` · Pago ${escHtml(l.comprobantepago)} (${escHtml(String(l.fechapago).slice(0, 10))})` : ''}</span>
      <span>Elaboró: ____________________ &nbsp; Propietario: ____________________</span>
    </div>
    <script>window.onload=function(){window.print();}</script>
  </body></html>`);
  w.document.close();
}

/** HTML del extracto de un socio (para imprimir uno o varios con salto de página). */
function htmlExtracto(e: any) {
  const t = e.tercero;
  const lado = (c: any) => (c.lado === 'FAVOR' ? 'A favor del socio' : 'A cargo del socio');
  return `
    <div style="page-break-after:always">
    <h1>Extracto del asociado</h1>
    <div class="muted">${escHtml(e.empresa?.razonsocial ?? 'Cootranar')} · NIT ${escHtml(e.empresa?.nit ?? '')}-${escHtml(e.empresa?.dv ?? '')}</div>
    <h2>${escHtml(t.nombre)} · ${escHtml(t.tipodocumento)} ${escHtml(t.documento)}</h2>
    <div class="muted">Período: ${escHtml(e.desde)} a ${escHtml(e.hasta)}${e.vehiculos?.length ? ` · Vehículos: ${escHtml(e.vehiculos.map((v: any) => `${v.numeromovil} (${v.placa})`).join(', '))}` : ''}</div>
    <h2>Resumen de saldos</h2>
    ${tablaHtml([{ t: 'Cuenta' }, { t: 'Concepto' }, { t: 'Saldo anterior', r: true }, { t: 'Débitos', r: true }, { t: 'Créditos', r: true }, { t: 'Saldo al corte', r: true }],
      (e.cuentas ?? []).map((c: any) => [`${c.codigo} ${c.nombre}`, lado(c), money(c.saldoInicial), money(c.debitos), money(c.creditos), money(c.saldoFinal)]),
      ['', '', '', '', 'Neto a favor del socio', money(e.totales.neto)])}
    ${e.liquidaciones?.length ? `<h2>Liquidaciones del período</h2>${tablaHtml(
      [{ t: 'N.º' }, { t: 'Móvil' }, { t: 'Período' }, { t: 'Viajes', r: true }, { t: 'Recaudado', r: true }, { t: 'Descuentos', r: true }, { t: 'Neto', r: true }, { t: 'Estado' }],
      e.liquidaciones.map((l: any) => [l.idliquidacion, `${l.numeromovil} ${l.placa}`, `${l.desde} a ${l.hasta}`, l.viajes, money(l.totalrecaudado), money(l.totaldescuentos), money(l.neto), l.estado + (l.fechapago ? ` ${l.fechapago}` : '')]),
      ['', '', '', '', money(e.totales.recaudado), money(e.totales.descuentos), money(e.totales.liquidado), ''])}` : ''}
    ${e.movimientos?.length ? `<h2>Detalle de movimientos</h2>${tablaHtml([{ t: 'Fecha' }, { t: 'Comprobante' }, { t: 'Cuenta' }, { t: 'Detalle' }, { t: 'Débito', r: true }, { t: 'Crédito', r: true }],
      e.movimientos.map((m: any) => [m.fecha, m.comprobante, m.codigo, m.detalle ?? '', m.debito ? money(m.debito) : '', m.credito ? money(m.credito) : '']))}` : ''}
    <p class="muted" style="margin-top:24px">Este extracto se genera de la contabilidad de la cooperativa. Si encuentra diferencias, comuníquese con contabilidad dentro de los 30 días siguientes.</p>
    </div>`;
}

function Extractos() {
  const m = useMensaje();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [filtro, setFiltro] = useState('');
  const [generando, setGenerando] = useState(false);
  const q = useQuery({ queryKey: ['cont', 'socios', hasta], queryFn: () => cont.get<any[]>('/socios', { hasta }) });
  const t = filtro.trim().toLowerCase();
  const filas = (q.data ?? []).filter((s) => !t || `${s.propietario} ${s.documento} ${s.vehiculos.join(' ')}`.toLowerCase().includes(t));
  const obtener = (s: any) => cont.get(`/socios/${s.idtercero}/extracto`, { desde, hasta });
  const imprimir = async (lista: any[]) => {
    const conTercero = lista.filter((s) => s.idtercero);
    if (!conTercero.length) { m.err(new Error('Los socios seleccionados aún no tienen movimientos contables')); return; }
    setGenerando(true);
    try {
      const extractos = [];
      for (const s of conTercero) extractos.push(await obtener(s));
      imprimirDocumento(conTercero.length === 1 ? `Extracto ${conTercero[0].propietario}` : `Extractos ${desde} a ${hasta}`, extractos.map(htmlExtracto).join(''));
    } catch (e) { m.err(e); } finally { setGenerando(false); }
  };
  const excel = async (s: any) => {
    try {
      const e: any = await obtener(s);
      exportarExcel(`extracto-${s.documento}-${desde}-${hasta}`, [
        { nombre: 'Saldos', filas: e.cuentas.map((c: any) => ({ Cuenta: c.codigo, Nombre: c.nombre, Lado: c.lado === 'FAVOR' ? 'A favor' : 'A cargo', 'Saldo anterior': c.saldoInicial, Débitos: c.debitos, Créditos: c.creditos, 'Saldo al corte': c.saldoFinal })) },
        { nombre: 'Liquidaciones', filas: e.liquidaciones.map((l: any) => ({ N: l.idliquidacion, Movil: l.numeromovil, Desde: l.desde, Hasta: l.hasta, Viajes: l.viajes, Recaudado: l.totalrecaudado, Descuentos: l.totaldescuentos, Neto: l.neto, Estado: l.estado })) },
        { nombre: 'Movimientos', filas: e.movimientos.map((x: any) => ({ Fecha: x.fecha, Comprobante: x.comprobante, Cuenta: x.codigo, Detalle: x.detalle, Debito: x.debito, Credito: x.credito })) },
      ]);
    } catch (err) { m.err(err); }
  };
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="contact_page" title="Extractos de socios (propietarios de buses vinculados)">
          <FiltroFechas desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
          <input placeholder="Buscar socio, documento o móvil…" value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ ...inputStyle, width: 240, padding: '7px 10px' }} />
          <Btn icon="print" disabled={generando || !filas.length} onClick={() => imprimir(filas)}>{generando ? 'Generando…' : `Imprimir ${filas.length} extracto(s)`}</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12.5, color: '#64748b' }}>Saldos al {hasta}: <b>a favor</b> = lo que la cooperativa le debe (recaudos por liquidar, liquidaciones por pagar, fondo de reposición); <b>a cargo</b> = lo que el socio debe (almacén a crédito, saldos de liquidaciones).</p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(s: any) => s.idusuario} vacio="No hay buses de socios registrados" columnas={[
          { label: 'Socio', render: (s: any) => <><b>{s.propietario}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{s.documento}</div></> },
          { label: 'Vehículos', render: (s: any) => s.vehiculos.join(', ') },
          { label: 'A favor', align: 'right', render: (s: any) => money(s.aFavor) },
          { label: 'A cargo', align: 'right', render: (s: any) => money(s.aCargo) },
          { label: 'Neto', align: 'right', render: (s: any) => <Valor v={s.neto} fuerte /> },
          { label: '', render: (s: any) => (
            <div style={{ display: 'flex', gap: 4 }}>
              <Btn small variant="secondary" icon="print" disabled={!s.idtercero || generando} onClick={() => imprimir([s])}>Extracto</Btn>
              <Btn small variant="ghost" icon="download" title="Excel" disabled={!s.idtercero} onClick={() => excel(s)} />
            </div>
          ) },
        ]} />
      </Card>
    </>
  );
}

function Liquidaciones() {
  const qc = useQueryClient();
  const m = useMensaje();
  const { puedeContabilizar, puedeTesoreria } = usePermisosContables();
  const [desde, setDesde] = useState(inicioMes());
  const [hasta, setHasta] = useState(hoyCO());
  const [nueva, setNueva] = useState<any | null>(null);
  const [pago, setPago] = useState<any | null>(null);
  const lista = useQuery({ queryKey: ['cont', 'liq', desde, hasta], queryFn: () => cont.get<any[]>('/transporte/liquidaciones', { desde, hasta }) });
  const inv = () => qc.invalidateQueries({ queryKey: ['cont'] });
  const ver = async (id: number) => { try { imprimirLiquidacion(await cont.get(`/transporte/liquidaciones/${id}`)); } catch (e) { m.err(e); } };
  const anular = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => cont.patch(`/transporte/liquidaciones/${id}/anular`, { motivo }),
    onSuccess: () => { m.ok('Liquidación anulada: los recaudos quedan otra vez pendientes'); inv(); }, onError: (e) => m.err(e),
  });
  const filas = lista.data ?? [];
  const tot = (k: string, est?: string) => filas.filter((x) => x.estado !== 'ANULADA' && (!est || x.estado === est)).reduce((a, x) => a + Number(x[k]), 0);
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {!puedeContabilizar && !puedeTesoreria && <BannerSoloLectura />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="Ingresos liquidados" valor={money(tot('totalrecaudado'))} />
        <Kpi label="Descuentos (ingreso y fondos)" valor={money(tot('totaldescuentos'))} tono="#15803d" />
        <Kpi label="Cargos al socio" valor={money(tot('totalcargos'))} />
        <Kpi label="Neto liquidado" valor={money(tot('neto'))} />
        <Kpi label="Pendiente por pagar" valor={money(tot('neto', 'LIQUIDADA'))} tono="#b45309" />
      </div>
      <Card>
        <CardHeader icon="request_quote" title="Extractos por bus (liquidaciones a propietarios)">
          <FiltroFechas desde={desde} hasta={hasta} onDesde={setDesde} onHasta={setHasta} />
          <Btn variant="secondary" icon="download" onClick={() => exportarExcel(`liquidaciones-${desde}-${hasta}`, [{ nombre: 'Liquidaciones', filas: filas.map((l) => ({
            N: l.idliquidacion, Movil: l.numeromovil, Placa: l.placa, Propietario: l.propietario, Desde: l.desde, Hasta: l.hasta, Viajes: l.viajes, Pasajeros: l.pasajeros,
            'VH01 Pasajes': Number(l.totalpasajes), 'VH09 Encomiendas': Number(l.totalencomiendas), 'VH10 Expresos': Number(l.totalexpresos),
            Ingresos: Number(l.totalrecaudado), Descuentos: Number(l.totaldescuentos), Cargos: Number(l.totalcargos), 'Saldo anterior': Number(l.saldoanterior),
            Interes: Number(l.interesmora), Neto: Number(l.neto), Estado: l.estado, Comprobante: l.comprobante, Pago: l.comprobantepago ?? '' })) }])}>Excel</Btn>
          {puedeContabilizar && <Btn icon="add" onClick={() => setNueva({ idvehiculo: '', desde: inicioMes(), hasta: hoyCO(), otros: [], observacion: '' })}>Nueva liquidación</Btn>}
        </CardHeader>
        <Tabla cargando={lista.isLoading} filas={filas} clave={(l: any) => l.idliquidacion} vacio="Sin liquidaciones en el período" columnas={[
          { label: 'N.º', render: (l: any) => <b>{l.idliquidacion}</b> },
          { label: 'Móvil', render: (l: any) => <>{l.numeromovil} · {l.placa}</> },
          { label: 'Propietario', render: (l: any) => l.propietario },
          { label: 'Período', render: (l: any) => `${String(l.desde).slice(0, 10)} a ${String(l.hasta).slice(0, 10)}` },
          { label: 'Ingresos', align: 'right', render: (l: any) => money(l.totalrecaudado) },
          { label: 'Descuentos', align: 'right', render: (l: any) => money(l.totaldescuentos) },
          { label: 'Cargos y saldo', align: 'right', render: (l: any) => money(Number(l.totalcargos ?? 0) + Number(l.saldoanterior ?? 0) + Number(l.interesmora ?? 0)) },
          { label: 'Neto', align: 'right', render: (l: any) => <Valor v={l.neto} fuerte /> },
          { label: 'Estado', render: (l: any) => <Badge tone={l.estado === 'PAGADA' ? 'green' : l.estado === 'ANULADA' ? 'gray' : 'amber'}>{l.estado}</Badge> },
          { label: '', render: (l: any) => (
            <div style={{ display: 'flex', gap: 4 }}>
              <Btn small variant="ghost" icon="print" title="Imprimir" onClick={() => ver(l.idliquidacion)} />
              {puedeTesoreria && l.estado === 'LIQUIDADA' && <Btn small variant="secondary" icon="payments" onClick={() => setPago({ ...l, medio: 'BANCO', idcuentabancaria: '', referencia: '', fecha: hoyCO() })}>Pagar</Btn>}
              {puedeContabilizar && l.estado !== 'ANULADA' && !l.comprobantepago && <Btn small variant="ghost" icon="block" title="Anular" onClick={() => { const motivo = pedirMotivo('anular la liquidación'); if (motivo) anular.mutate({ id: l.idliquidacion, motivo }); }} />}
            </div>
          ) },
        ]} />
      </Card>
      {nueva && <NuevaLiquidacion inicial={nueva} onClose={() => setNueva(null)} onOk={(r) => { m.ok(`Liquidación ${r.idliquidacion} registrada (${r.comprobante})`); setNueva(null); inv(); }} />}
      {pago && <PagarLiquidacion l={pago} onClose={() => setPago(null)} onOk={() => { m.ok('Pago registrado'); setPago(null); inv(); }} />}
    </>
  );
}

function NuevaLiquidacion({ inicial, onClose, onOk }: { inicial: any; onClose: () => void; onOk: (r: any) => void }) {
  const [f, setF] = useState<any>(inicial);
  const [err, setErr] = useState<string | null>(null);
  const vehiculos = useQuery({ queryKey: ['cont', 'transp', 'vehiculos'], queryFn: () => cont.get<any[]>('/transporte/vehiculos') });
  const cuerpo = () => ({ ...f, idvehiculo: Number(f.idvehiculo), otros: f.otros.filter((o: any) => o.nombre && Number(o.valor) > 0 && o.idcuenta).map((o: any) => ({ ...o, valor: Number(o.valor) })) });
  const prev = useQuery({
    queryKey: ['cont', 'liq-prev', f.idvehiculo, f.desde, f.hasta, JSON.stringify(f.otros)],
    queryFn: () => cont.post('/transporte/liquidaciones/previsualizar', cuerpo()), enabled: !!f.idvehiculo, retry: false,
  });
  const guardar = useMutation({ mutationFn: () => cont.post('/transporte/liquidaciones', cuerpo()), onSuccess: onOk, onError: (e: any) => setErr(e?.response?.data?.message ?? e.message) });
  const p: any = prev.data;
  const socios = (vehiculos.data ?? []).filter((v) => !v.espropio);
  return (
    <Modal titulo="Nueva liquidación a propietario" onClose={onClose} ancho={860}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <Grid cols={3}>
        <Field label="Vehículo de socio" required>
          <select value={f.idvehiculo} onChange={(e) => setF({ ...f, idvehiculo: e.target.value })} style={inputStyle}>
            <option value="">Seleccionar…</option>
            {socios.map((v) => <option key={v.idvehiculo} value={v.idvehiculo}>{v.numeromovil} · {v.placa} · {v.propietario}{v.pendiente ? ` · pendiente ${money(v.pendiente)}` : ''}</option>)}
          </select>
        </Field>
        <Field label="Desde (viajes)"><input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} style={inputStyle} /></Field>
        <Field label="Corte (hasta)" required><input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} style={inputStyle} /></Field>
      </Grid>
      <p style={{ fontSize: 12, color: '#64748b', margin: '8px 0 0' }}>Se liquida todo lo pendiente hasta la fecha de corte: pasajes, encomiendas despachadas, expresos, traslados y las cuotas de cargos ya vencidas. «Desde» solo define los viajes que se cuentan para el rodamiento.</p>

      <h4 style={{ margin: '16px 0 6px', fontSize: 13 }}>Otros descuentos puntuales (multas…) · combustible, anticipos, repuestos y nómina van en «Cargos al socio»</h4>
      {f.otros.map((o: any, i: number) => (
        <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 2fr auto', gap: 8, marginBottom: 6 }}>
          <input placeholder="Descripción" value={o.nombre} onChange={(e) => { const x = [...f.otros]; x[i] = { ...o, nombre: e.target.value }; setF({ ...f, otros: x }); }} style={inputStyle} />
          <input type="number" placeholder="Valor" value={o.valor} onChange={(e) => { const x = [...f.otros]; x[i] = { ...o, valor: e.target.value }; setF({ ...f, otros: x }); }} style={inputStyle} />
          <CuentaSelect value={o.idcuenta ?? null} onChange={(c) => { const x = [...f.otros]; x[i] = { ...o, idcuenta: c?.idcuenta ?? null }; setF({ ...f, otros: x }); }} placeholder="Cuenta contrapartida…" />
          <Btn small variant="ghost" icon="delete" title="Quitar" onClick={() => setF({ ...f, otros: f.otros.filter((_: any, k: number) => k !== i) })} />
        </div>
      ))}
      <Btn small variant="secondary" icon="add" onClick={() => setF({ ...f, otros: [...f.otros, { nombre: '', valor: '', idcuenta: null }] })}>Agregar descuento</Btn>

      {f.idvehiculo && (
        <div style={{ marginTop: 16, padding: 14, background: '#f8fafc', borderRadius: 8 }}>
          {prev.isLoading && <span style={{ color: '#94a3b8' }}>Calculando…</span>}
          {prev.error && <Alerta msg={{ tipo: 'err', texto: (prev.error as any)?.response?.data?.message ?? 'No se pudo calcular' }} />}
          {p && (
            <>
              <div style={{ fontSize: 13, marginBottom: 8 }}>Recaudos pendientes: <b>{p.movimientos}</b> movimientos · Encomiendas: <b>{p.encomiendas?.length ?? 0}</b> · Pasajeros: <b>{p.pasajeros}</b> · Viajes: <b>{p.viajes}</b></div>
              <Tabla filas={[
                ...p.ingresos.filter((x: any) => x.valor).map((x: any) => ({ k: x.codigo, nombre: `${x.codigo} ${x.nombre}${x.pasajeros ? ` · ${x.pasajeros} pasajeros` : ''}`, valor: x.valor, positivo: true })),
                ...p.detalle.map((x: any, i: number) => ({ k: `d${i}`, nombre: `(−) ${etiquetaDesc(x)}`, valor: -x.valor })),
                ...p.cargos.map((x: any) => ({ k: `c${x.idcuota}`, nombre: `(−) ${x.nombre}`, valor: -x.valor })),
                ...(p.saldoAnterior ? [{ k: 's', nombre: p.saldoAnterior > 0 ? '(−) Saldo en rojo anterior' : '(+) Saldo a favor anterior', valor: -p.saldoAnterior }] : []),
                ...(p.interes ? [{ k: 'i', nombre: `(−) Interés de mora ${p.tasaMora} %`, valor: -p.interes }] : []),
              ]} clave={(x: any) => x.k} columnas={[
                { label: 'Concepto', render: (x: any) => (x.positivo ? <b>{x.nombre}</b> : x.nombre) },
                { label: 'Valor', align: 'right', render: (x: any) => <Valor v={x.valor} fuerte={x.positivo} /> },
              ]} />
              {!!p.agencias?.length && <p style={{ fontSize: 12, color: '#64748b' }}>Pasajes por agencia: {p.agencias.map((a: any) => `${a.agencia} ${money(a.valor)} (${a.pasajeros})`).join(' · ')}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 15, marginTop: 8 }}>{p.neto >= 0 ? 'Neto a pagar' : 'Saldo en rojo'}: <b style={{ marginLeft: 8 }}><Valor v={p.neto} fuerte /></b></div>
              {p.neto < 0 && <p style={{ fontSize: 12, color: '#b45309' }}>Los descuentos y cargos superan los ingresos: el saldo en rojo pasa al siguiente extracto{p.tasaMora ? ` con interés del ${p.tasaMora} %` : ''}.</p>}
            </>
          )}
        </div>
      )}
      <Field label="Observación" style={{ marginTop: 12 }}><input value={f.observacion} onChange={(e) => setF({ ...f, observacion: e.target.value })} style={inputStyle} /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="check" disabled={!p || (!p.movimientos && !p.encomiendas?.length && !p.cargos?.length && !p.saldoAnterior) || guardar.isPending} onClick={() => guardar.mutate()}>Liquidar y contabilizar</Btn>
      </div>
    </Modal>
  );
}

function PagarLiquidacion({ l, onClose, onOk }: { l: any; onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState<any>(l);
  const [err, setErr] = useState<string | null>(null);
  const bancos = useQuery({ queryKey: ['cont', 'caja', 'bancos'], queryFn: () => cont.get<any[]>('/caja/cuentas-bancarias') });
  const pagar = useMutation({
    mutationFn: () => cont.post(`/transporte/liquidaciones/${l.idliquidacion}/pagar`, {
      medio: f.medio, idcuentabancaria: f.medio === 'BANCO' ? Number(f.idcuentabancaria) : undefined, referencia: f.referencia, fecha: f.fecha,
    }),
    onSuccess: onOk, onError: (e: any) => setErr(e?.response?.data?.message ?? e.message),
  });
  return (
    <Modal titulo={`Pagar liquidación ${l.idliquidacion} · ${money(l.neto)}`} onClose={onClose} ancho={560}>
      {err && <Alerta msg={{ tipo: 'err', texto: err }} onClose={() => setErr(null)} />}
      <p style={{ fontSize: 13, marginTop: 0 }}>{l.propietario} · móvil {l.numeromovil} ({l.placa})</p>
      <Grid cols={2}>
        <Field label="Medio" required>
          <select value={f.medio} onChange={(e) => setF({ ...f, medio: e.target.value })} style={inputStyle}>
            <option value="BANCO">Transferencia / cheque</option><option value="CAJA">Efectivo (mi turno de caja)</option>
          </select>
        </Field>
        <Field label="Fecha" required><input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} style={inputStyle} /></Field>
        {f.medio === 'BANCO' && (
          <Field label="Cuenta bancaria" required>
            <select value={f.idcuentabancaria} onChange={(e) => setF({ ...f, idcuentabancaria: e.target.value })} style={inputStyle}>
              <option value="">Seleccionar…</option>
              {(bancos.data ?? []).map((b) => <option key={b.idcuentabancaria} value={b.idcuentabancaria}>{b.banco} {b.numero}</option>)}
            </select>
          </Field>
        )}
        <Field label="Referencia" required={f.medio === 'BANCO'}><input value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} style={inputStyle} /></Field>
      </Grid>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="payments" disabled={pagar.isPending || (f.medio === 'BANCO' && (!f.idcuentabancaria || !f.referencia))} onClick={() => pagar.mutate()}>Registrar pago</Btn>
      </div>
    </Modal>
  );
}

function Vehiculos() {
  const qc = useQueryClient();
  const m = useMensaje();
  const [filtro, setFiltro] = useState('');
  const q = useQuery({ queryKey: ['cont', 'transp', 'vehiculos'], queryFn: () => cont.get<any[]>('/transporte/vehiculos') });
  const clasificar = useMutation({
    mutationFn: ({ id, espropio }: { id: number; espropio: boolean }) => cont.put(`/transporte/vehiculos/${id}`, { espropio }),
    onSuccess: () => { m.ok('Vehículo clasificado. Aplica a las ventas que se contabilicen desde ahora.'); qc.invalidateQueries({ queryKey: ['cont', 'transp'] }); },
    onError: (e) => m.err(e),
  });
  const t = filtro.trim().toLowerCase();
  const filas = (q.data ?? []).filter((v) => !t || `${v.numeromovil} ${v.placa} ${v.propietario}`.toLowerCase().includes(t));
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="directions_bus" title="Vehículos: propios de la cooperativa o de socios">
          <input placeholder="Buscar móvil, placa o propietario…" value={filtro} onChange={(e) => setFiltro(e.target.value)} style={{ ...inputStyle, width: 260, padding: '7px 10px' }} />
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12.5, color: '#64748b' }}>
          Bus <b>propio</b>: el pasaje es ingreso de la cooperativa. Bus <b>de socio</b>: el pasaje se registra como recaudo para el propietario (281505) y se le liquida descontando administración y demás conceptos.
          Si no lo clasifica, se considera propio cuando el documento del propietario es el NIT de la empresa.
        </p>
        <Tabla cargando={q.isLoading} filas={filas} clave={(v: any) => v.idvehiculo} vacio="No hay vehículos" columnas={[
          { label: 'Móvil', render: (v: any) => <b>{v.numeromovil}</b> },
          { label: 'Placa', render: (v: any) => v.placa },
          { label: 'Propietario', render: (v: any) => <>{v.propietario}<div style={{ fontSize: 11.5, color: '#64748b' }}>{v.documentopropietario}</div></> },
          { label: 'Tipo', render: (v: any) => <><Badge tone={v.espropio ? 'blue' : 'green'}>{v.espropio ? 'Propio' : 'De socio'}</Badge>{!v.clasificado && <span style={{ fontSize: 11, color: '#94a3b8' }}> (automático)</span>}</> },
          { label: 'Recaudo sin liquidar', align: 'right', render: (v: any) => (v.espropio ? '—' : money(v.pendiente)) },
          { label: 'Cargos por descontar', align: 'right', render: (v: any) => (v.espropio ? '—' : money(v.cargospendientes)) },
          { label: 'Última liquidación', render: (v: any) => (v.ultimaliquidacion ? String(v.ultimaliquidacion).slice(0, 10) : '—') },
          { label: '', render: (v: any) => (
            <Btn small variant="secondary" icon="swap_horiz" disabled={clasificar.isPending}
              onClick={() => clasificar.mutate({ id: v.idvehiculo, espropio: !v.espropio })}>{v.espropio ? 'Marcar de socio' : 'Marcar propio'}</Btn>
          ) },
        ]} />
      </Card>
    </>
  );
}

function Conceptos() {
  const qc = useQueryClient();
  const m = useMensaje();
  const q = useQuery({ queryKey: ['cont', 'transp', 'conceptos'], queryFn: () => cont.get<any[]>('/transporte/conceptos') });
  const [form, setForm] = useState<any | null>(null);
  const guardar = useMutation({
    mutationFn: () => (form.idconcepto ? cont.put(`/transporte/conceptos/${form.idconcepto}`, form) : cont.post('/transporte/conceptos', form)),
    onSuccess: () => { m.ok('Concepto guardado'); setForm(null); qc.invalidateQueries({ queryKey: ['cont', 'transp'] }); }, onError: (e) => m.err(e),
  });
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="tune" title="Descuentos que se aplican en cada liquidación">
          <Btn icon="add" onClick={() => setForm({ codigo: '', nombre: '', tipo: 'PORCENTAJE', valor: 0, idcuenta: null, orden: 10, activo: true, bases: ['PASAJES'], sobreneto: true })}>Nuevo descuento</Btn>
        </CardHeader>
        <p style={{ padding: '0 20px', fontSize: 12.5, color: '#64748b' }}>Orden de cálculo: primero los valores por pasajero (seguro $250 RC contractual + $250 RC extracontractual) y luego los porcentajes sobre sus fuentes, netos del seguro si así se marca. Los conceptos en 0 o inactivos no se descuentan.</p>
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(c: any) => c.idconcepto} vacio="Sin conceptos" columnas={[
          { label: 'Concepto', render: (c: any) => <><b>{c.nombre}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{c.codigo}</div></> },
          { label: 'Cálculo', render: (c: any) => <>{TIPOS[c.tipo]}<div style={{ fontSize: 11.5, color: '#64748b' }}>{(c.bases ?? ['PASAJES']).map((b: string) => FUENTES[b]).join(' + ')}{c.tipo === 'PORCENTAJE' && c.sobreneto !== false ? ' · neto de seguro' : ''}</div></> },
          { label: 'Valor', align: 'right', render: (c: any) => (c.tipo === 'PORCENTAJE' ? `${Number(c.valor)} %` : money(c.valor)) },
          { label: 'Cuenta', render: (c: any) => `${c.codigocuenta} ${c.nombrecuenta}` },
          { label: 'Estado', render: (c: any) => <Badge tone={c.activo ? 'green' : 'gray'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge> },
          { label: '', render: (c: any) => <Btn small variant="ghost" icon="edit" title="Editar" onClick={() => setForm({ ...c, valor: Number(c.valor) })} /> },
        ]} />
      </Card>
      {form && (
        <Modal titulo={form.idconcepto ? 'Editar descuento' : 'Nuevo descuento'} onClose={() => setForm(null)} ancho={620}>
          <Grid cols={2}>
            <Field label="Código" required><input value={form.codigo} onChange={(e) => setForm({ ...form, codigo: e.target.value })} style={inputStyle} /></Field>
            <Field label="Nombre" required><input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} style={inputStyle} /></Field>
            <Field label="Cálculo" required>
              <select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} style={inputStyle}>
                {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
            <Field label={form.tipo === 'PORCENTAJE' ? 'Porcentaje (%)' : 'Valor ($)'} required>
              <input type="number" min={0} step="any" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} style={inputStyle} />
            </Field>
            <Field label="Orden"><input type="number" value={form.orden} onChange={(e) => setForm({ ...form, orden: e.target.value })} style={inputStyle} /></Field>
          </Grid>
          {(form.tipo === 'PORCENTAJE' || form.tipo === 'VALOR_PASAJERO') && (
            <Field label={form.tipo === 'VALOR_PASAJERO' ? 'Pasajeros de' : 'Se calcula sobre'} required style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 13 }}>
                {Object.entries(FUENTES).map(([k, v]) => (
                  <label key={k} style={{ display: 'flex', gap: 6 }}>
                    <input type="checkbox" checked={(form.bases ?? []).includes(k)} onChange={(e) => setForm({ ...form, bases: e.target.checked ? [...(form.bases ?? []), k] : (form.bases ?? []).filter((b: string) => b !== k) })} /> {v}
                  </label>
                ))}
              </div>
            </Field>
          )}
          {form.tipo === 'PORCENTAJE' && (
            <label style={{ display: 'flex', gap: 6, marginTop: 10, fontSize: 13 }}><input type="checkbox" checked={form.sobreneto !== false} onChange={(e) => setForm({ ...form, sobreneto: e.target.checked })} /> Sobre el valor neto del seguro de pasajeros</label>
          )}
          <Field label="Cuenta contable (ingreso de la cooperativa, fondo o retención)" required style={{ marginTop: 12 }}>
            <CuentaSelect value={form.idcuenta} onChange={(c) => setForm({ ...form, idcuenta: c?.idcuenta ?? null })} />
            <CuentasSugeridasTransporte value={form.idcuenta} onElegir={(idcuenta) => setForm({ ...form, idcuenta })} />
          </Field>
          <label style={{ display: 'flex', gap: 6, marginTop: 12, fontSize: 13 }}><input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /> Activo</label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
            <Btn variant="secondary" onClick={() => setForm(null)}>Cancelar</Btn>
            <Btn icon="save" disabled={!form.codigo || !form.nombre || !form.idcuenta || ((form.tipo === 'PORCENTAJE' || form.tipo === 'VALOR_PASAJERO') && !(form.bases ?? []).length) || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</Btn>
          </div>
        </Modal>
      )}
      <ConceptosCargo />
    </>
  );
}

const NOMBRE_SUGERIDA: Record<string, string> = {
  INGRESO_ADMINISTRACION_VEHICULOS: 'Administración de pasajes', INGRESO_ADMINISTRACION_ENCOMIENDAS: 'Administración de encomiendas',
  INGRESO_ADMINISTRACION_EXPRESOS: 'Administración de expresos', SEGURO_RC_CONTRACTUAL: 'Seguro RC contractual',
  SEGURO_RC_EXTRACONTRACTUAL: 'Seguro RC extracontractual', FONDO_REPOSICION: 'Fondo de reposición', APORTES_SOCIALES: 'Aporte a capital',
  FONDO_VEHICULAR: 'Fondo vehicular', FONDO_ACCIDENTES: 'Fondo de accidentes', RETEFUENTE_POR_PAGAR: 'Retención en la fuente',
  CXC_PROPIETARIOS: 'Cuenta por cobrar a propietarios',
};

/** Cuentas ya parametrizadas para los conceptos de transporte: un clic las asigna al descuento. */
function CuentasSugeridasTransporte({ value, onElegir }: { value: number | null; onElegir: (idcuenta: number) => void }) {
  const sug = useQuery({ queryKey: ['cont', 'transp', 'cuentas-sugeridas'], queryFn: () => cont.get<{ concepto: string; idcuenta: number }[]>('/transporte/cuentas-sugeridas'), staleTime: 300_000 });
  const cuentas = useCuentasMovimiento();
  const lista = (sug.data ?? []).map((x) => ({ ...x, cuenta: (cuentas.data ?? []).find((c) => c.idcuenta === x.idcuenta) })).filter((x) => x.idcuenta);
  if (!lista.length) return null;
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ fontSize: 11.5, color: '#64748b', marginBottom: 4 }}>Cuentas sugeridas:</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {lista.map((x) => (
          <Btn key={x.concepto} small variant={value === x.idcuenta ? 'primary' : 'ghost'} onClick={() => onElegir(x.idcuenta)}
            title={x.cuenta ? `${x.cuenta.codigo} · ${x.cuenta.nombre}` : undefined}>
            {NOMBRE_SUGERIDA[x.concepto] ?? x.concepto}{x.cuenta ? ` · ${x.cuenta.codigo}` : ''}
          </Btn>
        ))}
      </div>
    </div>
  );
}
