import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { gh, type Cargo, type ContenidoPerfil, type PerfilCargo } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Btn, Check, Estado, Field, Grid, Input, Modal, Tabla, TextoLargo, errorMsg, etiqueta, fd, useCatalogos } from './ghUi';

const REQUISITOS: [string, string][] = [['educacion', 'Educación'], ['experiencia', 'Experiencia'], ['formacion', 'Formación / cursos'], ['licencia', 'Licencia'], ['otros', 'Otros']];
const LISTAS = [['competencias', 'Competencias'], ['cursos', 'Cursos obligatorios'], ['examenes', 'Exámenes médicos del cargo'], ['epp', 'Elementos de protección']] as const;
const lineas = (t: string) => t.split('\n').map((s) => s.trim()).filter(Boolean);
/** Siempre los exige el sistema; los demás los define el cargo. */
const DE_TODOS = ['DOCUMENTO_IDENTIDAD', 'HOJA_VIDA', 'AUTORIZACION_DATOS', 'AFILIACION_SEGURIDAD_SOCIAL', 'CONTRATO_FIRMADO', 'OTRO'];

/** Manual de funciones: se trabaja en borrador y al aprobarlo reemplaza la versión vigente. */
export function PerfilCargoModal({ cargo, onClose, onOk }: { cargo: Cargo; onClose: () => void; onOk: (t: string) => void }) {
  const q = useQuery({ queryKey: ['gh', 'perfiles', cargo.idcargo], retry: false, queryFn: () => gh.get<PerfilCargo[]>(`/cargos/${cargo.idcargo}/perfiles`) });
  return (
    <Modal titulo={`Perfil del cargo ${cargo.nombre}`} onClose={onClose} ancho={900}>
      {q.isLoading ? <p>Cargando…</p>
        : q.error ? <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error) }} />
          : <Editor cargo={cargo} versiones={q.data ?? []} onClose={onClose} onOk={onOk} />}
    </Modal>
  );
}

function Editor({ cargo, versiones, onClose, onOk }: { cargo: Cargo; versiones: PerfilCargo[]; onClose: () => void; onOk: (t: string) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const borrador = versiones.find((v) => v.estado === 'BORRADOR');
  const inicial: ContenidoPerfil = borrador?.contenido
    ?? { proposito: cargo.proposito, funciones: cargo.funciones ?? [], requisitos: cargo.requisitos ?? {}, exigencias: cargo.exigencias ?? {} };
  const [proposito, setProposito] = useState(inicial.proposito ?? '');
  const [funciones, setFunciones] = useState(inicial.funciones.join('\n'));
  const [req, setReq] = useState<Record<string, string>>(inicial.requisitos);
  const [docs, setDocs] = useState<string[]>(inicial.exigencias.documentos ?? []);
  const [ex, setEx] = useState<Record<string, string>>(() => Object.fromEntries(LISTAS.map(([k]) => [k, (inicial.exigencias[k] ?? []).join('\n')])));
  const [fisicos, setFisicos] = useState(inicial.exigencias.fisicos ?? '');
  const [motivo, setMotivo] = useState(borrador?.motivo ?? '');
  const guardar = useMutation({
    mutationFn: async (aprobar: boolean) => {
      const p = await gh.put<PerfilCargo>(`/cargos/${cargo.idcargo}/perfil`, {
        proposito, funciones: lineas(funciones), requisitos: Object.fromEntries(Object.entries(req).filter(([, v]) => v?.trim())), motivo: motivo || undefined,
        exigencias: { documentos: docs, ...Object.fromEntries(LISTAS.map(([k]) => [k, lineas(ex[k])])), fisicos: fisicos || undefined },
      });
      if (aprobar) await gh.patch(`/cargos/perfiles/${p.idperfil}/aprobar`);
      return aprobar ? `Perfil aprobado: versión ${p.version}` : 'Borrador guardado';
    },
    onSuccess: (t) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(t); },
  });
  return (
    <>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error) }} />}
      <p style={{ fontSize: 12.5, color: '#64748b', marginTop: 0 }}>
        {borrador ? `Está editando el borrador de la versión ${borrador.version}.` : 'Al guardar se crea una versión nueva en borrador.'} El cargo conserva el perfil vigente hasta que se apruebe el nuevo.
      </p>
      <Field label="Misión del cargo" required><TextoLargo value={proposito} maxLength={2000} onChange={(e) => setProposito(e.target.value)} /></Field>
      <Field label="Funciones (una por línea)" required><TextoLargo rows={6} value={funciones} onChange={(e) => setFunciones(e.target.value)} /></Field>
      <Grid cols={2}>
        {REQUISITOS.map(([k, l]) => (
          <Field key={k} label={l}><Input value={req[k] ?? ''} maxLength={500} onChange={(e) => setReq((r) => ({ ...r, [k]: e.target.value }))} /></Field>
        ))}
        <Field label="Requisitos físicos"><Input value={fisicos} maxLength={500} onChange={(e) => setFisicos(e.target.value)} /></Field>
      </Grid>
      <Grid cols={2}>
        {LISTAS.map(([k, l]) => (
          <Field key={k} label={`${l} (uno por línea)`}><TextoLargo value={ex[k]} onChange={(e) => setEx((x) => ({ ...x, [k]: e.target.value }))} /></Field>
        ))}
      </Grid>
      <Field label="Documentos adicionales de la hoja de vida">
        <div style={{ display: 'flex', gap: '6px 16px', flexWrap: 'wrap' }}>
          {(cat.data?.tiposDocEmpleado ?? []).filter((t) => !DE_TODOS.includes(t)).map((t) => (
            <Check key={t} label={etiqueta(t)} checked={docs.includes(t)} onChange={(v) => setDocs((x) => (v ? [...x, t] : x.filter((y) => y !== t)))} />
          ))}
        </div>
      </Field>
      <Field label="Qué cambió"><Input value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} /></Field>
      <Tabla filas={versiones.filter((v) => v.estado !== 'BORRADOR')} clave={(v) => v.idperfil} vacio="Aún no hay versiones aprobadas"
        columnas={[
          { label: 'Versión', render: (v) => v.version },
          { label: 'Vigente desde', render: (v) => fd(v.vigentedesde) },
          { label: 'Cambio', render: (v) => v.motivo ?? '—' },
          { label: 'Aprobó', render: (v) => v.aprueba || '—' },
          { label: 'Estado', render: (v) => <Estado v={v.estado} /> },
        ]} />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn variant="secondary" icon="save" disabled={guardar.isPending} onClick={() => guardar.mutate(false)}>Guardar borrador</Btn>
        <Btn icon="verified" disabled={guardar.isPending || !proposito.trim() || !lineas(funciones).length} onClick={() => guardar.mutate(true)}>Aprobar versión</Btn>
      </div>
    </>
  );
}
