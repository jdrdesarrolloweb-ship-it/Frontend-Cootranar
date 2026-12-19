import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type PlantillaDocumento, type PlantillasDocumentos } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Alerta, Badge, Btn, Card, Encabezado, Field, Grid, Input, Modal, Tabla, TextoLargo, errorMsg, fd, hoyCO, useMensaje, usePuedeGestionar } from './ghUi';

/** Plantillas de contratos y cartas. Guardar crea una versión nueva; las anteriores se conservan. */
export const PlantillasContratoPage = () => {
  const nav = useNavigate();
  const m = useMensaje();
  const [ver, setVer] = useState<PlantillaDocumento | null>(null);
  const q = useQuery({ queryKey: ['gh', 'contratos', 'plantillas'], queryFn: () => gh.get<PlantillasDocumentos>('/contratos/plantillas') });
  return (
    <Layout>
      <Encabezado icono="description" titulo="Plantillas de documentos" subtitulo="Contratos y cartas con versión y vigencia">
        <Btn variant="secondary" icon="contract" onClick={() => nav(ROUTES.GH_CONTRATOS)}>Contratos</Btn>
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />}
      <Card>
        <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>El texto base es un punto de partida: el abogado laboral debe revisarlo antes de usarlo.</p>
        <Tabla cargando={q.isLoading} filas={q.data?.plantillas ?? []} clave={(p) => p.codigo} onFila={setVer}
          columnas={[
            { label: 'Documento', render: (p) => <b>{p.nombre}</b> },
            { label: 'Versión vigente', render: (p) => (p.version ? `Versión ${p.version}` : <Badge tone="amber">Texto base</Badge>) },
            { label: 'Vigente desde', render: (p) => fd(p.vigentedesde) },
            { label: 'Versiones', align: 'right', render: (p) => p.versiones.length },
          ]} />
      </Card>
      {ver && q.data && <PlantillaModal p={ver} campos={q.data.campos} onClose={() => setVer(null)} onOk={(t) => { setVer(null); m.ok(t); }} />}
    </Layout>
  );
};

function PlantillaModal({ p, campos, onClose, onOk }: { p: PlantillaDocumento; campos: PlantillasDocumentos['campos']; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const [contenido, setContenido] = useState(p.contenido);
  const [vigentedesde, setVigente] = useState(hoyCO());
  const [nota, setNota] = useState('');
  const guardar = useMutation({
    mutationFn: () => gh.post<{ version: number }>('/contratos/plantillas', { codigo: p.codigo, contenido, vigentedesde, nota: nota || undefined }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ['gh', 'contratos', 'plantillas'] }); onOk(`Versión ${r.version} guardada`); },
  });
  return (
    <Modal titulo={p.nombre} onClose={onClose} ancho={960}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <Field label="Texto">
        <TextoLargo rows={18} value={contenido} readOnly={!puede} maxLength={30000} onChange={(e) => setContenido(e.target.value)} style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12.5 }} />
      </Field>
      <details style={{ fontSize: 12.5, color: '#475569', margin: '8px 0' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Campos disponibles y formato</summary>
        <p style={{ margin: '6px 0' }}>Una línea que empieza con # es el título, con ## un subtítulo y con - un punto de la lista.</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: 4 }}>
          {campos.map((c) => <div key={c.campo}><code>{`{{${c.campo}}}`}</code> {c.descripcion}</div>)}
        </div>
      </details>
      {!!p.versiones.length && (
        <Tabla filas={p.versiones} clave={(v) => v.version} columnas={[
          { label: 'Versión', render: (v) => v.version },
          { label: 'Vigente desde', render: (v) => fd(v.vigentedesde) },
          { label: 'Nota', render: (v) => v.nota ?? '—' },
          { label: 'Autor', render: (v) => v.autor || '—' },
          { label: '', align: 'right', render: (v) => <Btn small variant="ghost" onClick={() => setContenido(v.contenido)}>Cargar texto</Btn> },
        ]} />
      )}
      {puede && <>
        <Grid cols={2}>
          <Field label="Vigente desde" required><Input type="date" min={hoyCO()} value={vigentedesde} onChange={(e) => setVigente(e.target.value)} /></Field>
          <Field label="Qué cambió"><Input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} /></Field>
        </Grid>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
          <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
          <Btn icon="save" disabled={guardar.isPending || !contenido.trim() || !vigentedesde || contenido === p.contenido} onClick={() => guardar.mutate()}>Guardar versión nueva</Btn>
        </div>
      </>}
    </Modal>
  );
}
