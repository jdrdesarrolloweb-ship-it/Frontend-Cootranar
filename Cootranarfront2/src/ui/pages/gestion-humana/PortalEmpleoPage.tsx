import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import { Alerta, Badge, BLUE, Btn, Card, Field, Grid, Input, Modal, Select, errorMsg, fd } from './ghUi';

interface VacantePublica {
  idvacante: number;
  titulo: string;
  descripcion: string | null;
  requisitos: string | null;
  plazas: number;
  fechaapertura: string;
  fechacierre: string | null;
  cargo: string;
  area: string;
  ciudad: string | null;
}

/** Portal público de empleo (sin inicio de sesión) con autorización obligatoria de tratamiento de datos (Ley 1581). */
export const PortalEmpleoPage = () => {
  const [busqueda, setBusqueda] = useState('');
  const [postular, setPostular] = useState<VacantePublica | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['gh', 'publico', 'vacantes'],
    queryFn: () => gh.get<VacantePublica[]>('/publico/vacantes'),
  });
  const filtradas = (q.data ?? []).filter((v) =>
    !busqueda.trim() || `${v.titulo} ${v.cargo} ${v.area} ${v.ciudad ?? ''}`.toLowerCase().includes(busqueda.trim().toLowerCase())
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', padding: '32px 16px' }}>
      <div style={{ maxWidth: 920, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <h1 style={{ margin: 0, color: BLUE, fontSize: 26 }}>Portal de Empleo · Cootranar</h1>
            <p style={{ margin: '4px 0 0', color: '#475569', fontSize: 14 }}>Consulta nuestras vacantes abiertas y postúlate en línea.</p>
          </div>
          <Link to={ROUTES.LOGIN} style={{ fontSize: 13, color: BLUE, fontWeight: 600, textDecoration: 'none' }}>Ingresar a la plataforma →</Link>
        </div>

        {exito && <Alerta msg={{ tipo: 'ok', texto: exito }} onClose={() => setExito(null)} />}
        {q.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(q.error, 'No se pudieron cargar las vacantes') }} />}

        <div style={{ marginBottom: 16 }}>
          <Input placeholder="Buscar por cargo, área o ciudad…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>

        {q.isLoading && <Card><p>Cargando vacantes abiertas…</p></Card>}
        {!q.isLoading && !filtradas.length && (
          <Card><p style={{ margin: 0, color: '#64748b' }}>No hay vacantes abiertas que coincidan con tu búsqueda en este momento.</p></Card>
        )}

        <div style={{ display: 'grid', gap: 14 }}>
          {filtradas.map((v) => (
            <Card key={v.idvacante}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: '0 0 6px', color: '#0f172a' }}>{v.titulo}</h3>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: '#475569' }}>
                    <Badge tone="blue">{v.cargo}</Badge>
                    <Badge tone="gray">{v.area}</Badge>
                    {v.ciudad && <Badge tone="green">{v.ciudad}</Badge>}
                    <span>Plazas: <b>{v.plazas}</b></span>
                    {v.fechacierre && <span>Cierre: <b>{fd(v.fechacierre)}</b></span>}
                  </div>
                </div>
                <Btn icon="send" onClick={() => setPostular(v)}>Postularme</Btn>
              </div>
              {v.descripcion && <p style={{ fontSize: 13.5, color: '#334155', margin: '12px 0 6px', whiteSpace: 'pre-line' }}>{v.descripcion}</p>}
              {v.requisitos && <p style={{ fontSize: 12.5, color: '#475569', margin: 0, whiteSpace: 'pre-line' }}><b>Requisitos:</b> {v.requisitos}</p>}
            </Card>
          ))}
        </div>
      </div>

      {postular && (
        <PostulacionModal
          vacante={postular}
          onClose={() => setPostular(null)}
          onOk={() => {
            setPostular(null);
            setExito(`Tu postulación a "${postular.titulo}" fue recibida correctamente. ¡Gracias por aplicar!`);
          }}
        />
      )}
    </div>
  );
};

function PostulacionModal({ vacante, onClose, onOk }: { vacante: VacantePublica; onClose: () => void; onOk: () => void }) {
  const [f, setF] = useState({
    tipodocumento: 'CC', documento: '', nombres: '', apellidos: '', correo: '', telefono: '', hojavidaurl: '', autorizaciondatos: false,
  });
  const m = useMutation({
    mutationFn: () => gh.post('/publico/postular', { ...f, idvacante: vacante.idvacante }),
    onSuccess: onOk,
  });
  const set = (k: keyof typeof f) => (v: string | boolean) => setF((x) => ({ ...x, [k]: v }));

  return (
    <Modal titulo={`Postularme · ${vacante.titulo}`} onClose={onClose} ancho={580}>
      {m.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(m.error) }} />}
      <Grid cols={2}>
        <Field label="Tipo de documento" required>
          <Select value={f.tipodocumento} onChange={(v) => set('tipodocumento')(v)} opciones={[
            { value: 'CC', label: 'Cédula de ciudadanía' }, { value: 'CE', label: 'Cédula de extranjería' },
            { value: 'PA', label: 'Pasaporte' }, { value: 'PPT', label: 'Permiso por Protección Temporal' },
          ]} />
        </Field>
        <Field label="Número de documento" required><Input value={f.documento} onChange={(e) => set('documento')(e.target.value)} /></Field>
        <Field label="Nombres" required><Input value={f.nombres} onChange={(e) => set('nombres')(e.target.value)} /></Field>
        <Field label="Apellidos" required><Input value={f.apellidos} onChange={(e) => set('apellidos')(e.target.value)} /></Field>
        <Field label="Correo electrónico" required><Input type="email" value={f.correo} onChange={(e) => set('correo')(e.target.value)} /></Field>
        <Field label="Teléfono" required><Input value={f.telefono} onChange={(e) => set('telefono')(e.target.value)} /></Field>
      </Grid>
      <Field label="Enlace a hoja de vida (opcional, PDF/Drive)"><Input value={f.hojavidaurl} onChange={(e) => set('hojavidaurl')(e.target.value)} placeholder="https://…" /></Field>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 12.5, marginTop: 12, cursor: 'pointer', color: '#334155' }}>
        <input type="checkbox" checked={f.autorizaciondatos} onChange={(e) => set('autorizaciondatos')(e.target.checked)} />
        <span>Autorizo de manera previa, expresa e informada el tratamiento de mis datos personales para fines de selección laboral conforme a la Ley 1581 de 2012.</span>
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="send" disabled={!f.documento || !f.nombres || !f.apellidos || !f.correo || !f.telefono || !f.autorizaciondatos || m.isPending} onClick={() => m.mutate()}>
          Enviar postulación
        </Btn>
      </div>
    </Modal>
  );
}
