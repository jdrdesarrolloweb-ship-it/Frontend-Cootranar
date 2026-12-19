import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type Contrato, type DocumentoContrato } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Avisos, Btn, Field, Input, Modal, SubirArchivo, VerArchivo, errorMsg, escHtml, fd, fh, hoyCO, imprimirDocumento } from './ghUi';

/** Texto de la plantilla a HTML: "# " título, "## " subtítulo, "- " lista y una línea en blanco entre párrafos. */
export function plantillaAHtml(texto: string) {
  const partes: string[] = [];
  let parrafo: string[] = [];
  let lista: string[] = [];
  const cerrar = () => {
    if (parrafo.length) partes.push(`<p>${parrafo.join('<br>')}</p>`);
    if (lista.length) partes.push(`<ul>${lista.map((x) => `<li>${x}</li>`).join('')}</ul>`);
    parrafo = []; lista = [];
  };
  for (const linea of texto.split('\n')) {
    if (linea.startsWith('## ')) { cerrar(); partes.push(`<h2>${escHtml(linea.slice(3))}</h2>`); }
    else if (linea.startsWith('# ')) { cerrar(); partes.push(`<h1 style="text-align:center">${escHtml(linea.slice(2))}</h1>`); }
    else if (linea.startsWith('- ')) { if (parrafo.length) cerrar(); lista.push(escHtml(linea.slice(2))); }
    else if (!linea.trim()) cerrar();
    else { if (lista.length) cerrar(); parrafo.push(escHtml(linea)); }
  }
  cerrar();
  return partes.join('');
}

const firma = (nombre: string | null, detalle: string) =>
  `<div style="flex:1;border-top:1px solid #000;padding-top:6px;margin-top:64px"><b>${escHtml(nombre ?? '')}</b><br>${escHtml(detalle)}</div>`;

function imprimirDocumentoContrato(d: DocumentoContrato) {
  const empresa = firma(d.firmante.nombre ?? d.empresa.razonsocial, `${d.firmante.cargo} · ${d.empresa.razonsocial}`);
  const trabajador = firma(d.trabajador, d.firma === 'EMPRESA' ? `${d.documento} · Recibido, fecha: ____________` : `${d.documento} · El trabajador`);
  imprimirDocumento(escHtml(`${d.nombre} ${d.numero}`), `
    <div style="max-width:720px;margin:0 auto;font-size:13px;line-height:1.55;text-align:justify">
      <div style="text-align:center;margin-bottom:18px"><b>${escHtml(d.empresa.razonsocial)}</b><br>NIT ${escHtml(`${d.empresa.nit ?? ''}${d.empresa.dv ? `-${d.empresa.dv}` : ''}`)}</div>
      ${plantillaAHtml(d.contenido)}
      <div style="display:flex;gap:48px;page-break-inside:avoid;text-align:left">${empresa}${trabajador}</div>
    </div>`);
}

/** Genera el documento, avisa si quedan datos en blanco y lo abre para imprimir. */
export function useGenerarDocumento(onError: (e: unknown) => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ idcontrato, codigo, idmodificacion }: { idcontrato: number; codigo?: string; idmodificacion?: number }) =>
      gh.post<DocumentoContrato>(`/contratos/${idcontrato}/documentos`, { codigo, idmodificacion, guardar: true }),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: ['gh', 'contrato-documentos'] });
      if (d.faltan.length) window.alert(`Estos datos no están registrados y salen en blanco:\n\n${d.faltan.join('\n')}`);
      imprimirDocumentoContrato(d);
    },
    onError,
  });
}

type Registro = 'firma' | 'arl' | 'no-prorroga';
const REGISTROS: Record<Registro, { titulo: string; fecha: string; archivo: string; nota: string; cuerpo: (fecha: string, url: string) => Record<string, string> }> = {
  firma: {
    titulo: 'Registrar contrato firmado', fecha: 'Fecha de firma', archivo: 'Contrato firmado',
    nota: 'Sin el contrato firmado no se puede asignar el primer turno.', cuerpo: (f, u) => ({ fechafirma: f, firmadourl: u }),
  },
  arl: {
    titulo: 'Registrar afiliación a la ARL', fecha: 'Cubre desde', archivo: 'Soporte de afiliación',
    nota: 'La cobertura empieza al día siguiente de la afiliación: debe estar lista antes del primer día de trabajo.', cuerpo: (f, u) => ({ fechaarl: f, soportearlurl: u }),
  },
  'no-prorroga': {
    titulo: 'Registrar carta de no prórroga', fecha: 'Fecha de entrega al trabajador', archivo: 'Carta con constancia de recibido',
    nota: 'Sin esta carta, entregada con el preaviso completo, el contrato se prorroga por ley.', cuerpo: (f, u) => ({ fecha: f, url: u }),
  },
};

export function RegistroContratoModal({ idcontrato, idempleado, registro, onClose, onOk }: {
  idcontrato: number; idempleado: number; registro: Registro; onClose: () => void; onOk: (avisos: string[]) => void;
}) {
  const r = REGISTROS[registro];
  const qc = useQueryClient();
  const [fecha, setFecha] = useState(hoyCO());
  const [url, setUrl] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => gh.patch<Contrato>(`/contratos/${idcontrato}/${registro}`, r.cuerpo(fecha, url ?? '')),
    onSuccess: (k) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(k.avisos ?? []); },
  });
  return (
    <Modal titulo={r.titulo} onClose={onClose} ancho={520}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>{r.nota}</p>
      <Field label={r.fecha} required><Input type="date" value={fecha} max={registro === 'arl' ? undefined : hoyCO()} onChange={(e) => setFecha(e.target.value)} /></Field>
      <Field label={r.archivo} required><SubirArchivo value={url} onChange={setUrl} idempleado={idempleado} etiquetaBtn="Cargar archivo" /></Field>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={!fecha || !url || m.isPending} onClick={() => m.mutate()}>Guardar</Btn>
      </div>
    </Modal>
  );
}

interface DocGenerado {
  iddocumento: number; nombre: string; version: number; fecha: string; usuario: string;
  firmado?: boolean; firma_hash?: string | null; firma_nombre?: string | null; firma_documento?: string | null; firma_fecha?: string | null;
}

function FirmaElectronicaModal({ idcontrato, doc, trabajador, documento, onClose, onOk }: {
  idcontrato: number; doc: DocGenerado; trabajador: string; documento: string; onClose: () => void; onOk: () => void;
}) {
  const qc = useQueryClient();
  const [nombre, setNombre] = useState(trabajador);
  const [docNum, setDocNum] = useState(documento);
  const [acepta, setAcepta] = useState(false);
  const m = useMutation({
    mutationFn: () => gh.post(`/contratos/${idcontrato}/documentos/${doc.iddocumento}/firmar`, { nombre, documento: docNum }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(); },
  });
  return (
    <Modal titulo={`Firma electrónica · ${doc.nombre}`} onClose={onClose} ancho={520}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
        Se generará un sello criptográfico SHA-256 inmutable con fecha, hora, identidad del firmante e IP (Ley 527 de 1999). Una vez firmado, el documento no podrá editarse.
      </p>
      <Field label="Nombre completo del firmante" required><Input value={nombre} onChange={(e) => setNombre(e.target.value)} /></Field>
      <Field label="Número de documento" required><Input value={docNum} onChange={(e) => setDocNum(e.target.value)} /></Field>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, marginTop: 10, cursor: 'pointer' }}>
        <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
        <span>Confirmo haber leído y aceptado el contenido íntegro del documento para estampar la firma electrónica.</span>
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="verified" disabled={!nombre.trim() || !docNum.trim() || !acepta || m.isPending} onClick={() => m.mutate()}>Firmar electrónicamente</Btn>
      </div>
    </Modal>
  );
}

/** Firma, ARL, carta de no prórroga y documentos que se imprimen desde el contrato. */
export function DocumentosDelContrato({ k, puede }: { k: Contrato; puede: boolean }) {
  const [error, setError] = useState<unknown>(null);
  const [registro, setRegistro] = useState<Registro | null>(null);
  const [firmarDoc, setFirmarDoc] = useState<DocGenerado | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const generar = useGenerarDocumento(setError);
  const hechos = useQuery({
    queryKey: ['gh', 'contrato-documentos', k.idcontrato],
    queryFn: () => gh.get<DocGenerado[]>(`/contratos/${k.idcontrato}/documentos`),
  });
  const imprimir = (codigo?: string) => { setError(null); generar.mutate({ idcontrato: k.idcontrato, codigo }); };
  const vigente = k.estado === 'VIGENTE';
  const filas: { id: Registro; texto: string; fecha?: string | null; url?: string | null; ver: boolean }[] = [
    { id: 'firma', texto: 'Contrato firmado', fecha: k.fechafirma, url: k.firmadourl, ver: k.estado !== 'ANULADO' },
    { id: 'arl', texto: 'Cobertura de la ARL', fecha: k.fechaarl, url: k.soportearlurl, ver: vigente || !!k.fechaarl },
    { id: 'no-prorroga', texto: 'Carta de no prórroga', fecha: k.fechanoprorroga, url: k.noprorrogaurl, ver: k.tipo === 'FIJO' && (vigente || !!k.fechanoprorroga) },
  ];
  const ultimo = hechos.data?.[0];
  return (
    <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, marginBottom: 14 }}>
      {!!error && <Alerta msg={{ tipo: 'err', texto: errorMsg(error) }} />}
      <Avisos avisos={avisos} />
      {filas.filter((x) => x.ver).map((x) => (
        <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, padding: '4px 0' }}>
          <span className="material-symbols-outlined" style={{ fontSize: 19, color: x.fecha ? '#15803d' : x.id === 'no-prorroga' ? '#94a3b8' : '#b45309' }}>
            {x.fecha ? 'check_circle' : 'radio_button_unchecked'}
          </span>
          <span style={{ flex: 1 }}>{x.texto}: <b>{x.fecha ? fd(x.fecha) : 'sin registrar'}</b></span>
          {x.url && <VerArchivo url={x.url} />}
          {puede && (vigente || x.id === 'firma') && <Btn small variant="ghost" icon="edit" onClick={() => setRegistro(x.id)}>{x.fecha ? 'Cambiar' : 'Registrar'}</Btn>}
        </div>
      ))}
      {puede && k.estado !== 'ANULADO' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          <Btn small variant="secondary" icon="print" disabled={generar.isPending} onClick={() => imprimir()}>Contrato</Btn>
          {vigente && k.tipo === 'FIJO' && <Btn small variant="secondary" icon="print" disabled={generar.isPending} onClick={() => imprimir('CARTA_NO_PRORROGA')}>Carta de no prórroga</Btn>}
          {k.estado === 'TERMINADO' && <>
            <Btn small variant="secondary" icon="print" disabled={generar.isPending} onClick={() => imprimir('CARTA_TERMINACION')}>Carta de terminación</Btn>
            <Btn small variant="secondary" icon="print" disabled={generar.isPending} onClick={() => imprimir('CARTA_CESANTIAS')}>Carta de cesantías</Btn>
          </>}
          {ultimo && !ultimo.firmado && <Btn small icon="draw" onClick={() => setFirmarDoc(ultimo)}>Firmar electrónicamente</Btn>}
        </div>
      )}
      {ultimo && (
        <p style={{ fontSize: 11.5, color: '#64748b', margin: '8px 0 0' }}>
          Último generado: {ultimo.nombre}, versión {ultimo.version}, {fh(ultimo.fecha)}, por {ultimo.usuario || '—'}
          {ultimo.firmado && (
            <span style={{ color: '#15803d', fontWeight: 600 }}>
              {' '}· Firmado electrónicamente por {ultimo.firma_nombre} ({ultimo.firma_documento}) el {fh(ultimo.firma_fecha)} · SHA-256: {String(ultimo.firma_hash || '').slice(0, 12)}…
            </span>
          )}
        </p>
      )}
      {registro && <RegistroContratoModal idcontrato={k.idcontrato} idempleado={k.idempleado} registro={registro} onClose={() => setRegistro(null)}
        onOk={(av) => { setRegistro(null); setAvisos(av); }} />}
      {firmarDoc && <FirmaElectronicaModal idcontrato={k.idcontrato} doc={firmarDoc} trabajador={k.empleado} documento={k.documento}
        onClose={() => setFirmarDoc(null)} onOk={() => { setFirmarDoc(null); setAvisos(['Documento firmado electrónicamente con sello SHA-256.']); }} />}
    </div>
  );
}
