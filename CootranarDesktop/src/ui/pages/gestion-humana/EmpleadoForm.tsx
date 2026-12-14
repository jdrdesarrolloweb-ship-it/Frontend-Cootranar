import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { gh } from '../../../infrastructure/services/gestionHumanaApi';
import { Alerta, Btn, Field, Grid, Modal, Select, Input, TextoLargo, SubirArchivo, useCatalogos, useCiudades, errorMsg } from './ghUi';

const CAMPOS = ['tipodocumento', 'documento', 'fechaexpedicion', 'primernombre', 'otrosnombres', 'primerapellido', 'segundoapellido',
  'fechanacimiento', 'sexo', 'estadocivil', 'gruposanguineo', 'correo', 'telefono', 'direccion', 'idciudad', 'fotourl',
  'eps', 'afp', 'fondocesantias', 'cajacompensacion', 'arl', 'banco', 'tipocuenta', 'numerocuenta', 'observaciones'] as const;
type Campo = typeof CAMPOS[number];

const Titulo = ({ t }: { t: string }) => <div style={{ fontWeight: 800, fontSize: 12.5, color: '#0D3B8E', textTransform: 'uppercase', margin: '14px 0 6px', letterSpacing: '.03em' }}>{t}</div>;

/** Crea o edita los datos personales, de seguridad social y de pago de un empleado. */
export function EmpleadoForm({ empleado, onClose, onOk }: { empleado?: Record<string, any> | null; onClose: () => void; onOk: (e: any) => void }) {
  const qc = useQueryClient();
  const cat = useCatalogos();
  const ciudades = useCiudades();
  const [f, setF] = useState<Record<Campo, string>>(() => Object.fromEntries(CAMPOS.map((k) => {
    const v = empleado?.[k];
    return [k, v === null || v === undefined ? (k === 'tipodocumento' ? 'CC' : '') : (k.startsWith('fecha') ? String(v).slice(0, 10) : String(v))];
  })) as Record<Campo, string>);
  const set = (k: Campo) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  const guardar = useMutation({
    mutationFn: () => {
      const body = Object.fromEntries(CAMPOS.map((k) => [k, f[k] === '' ? null : k === 'idciudad' ? Number(f[k]) : f[k]]));
      return empleado?.idempleado ? gh.put(`/empleados/${empleado.idempleado}`, body) : gh.post('/empleados', body);
    },
    onSuccess: (e) => { qc.invalidateQueries({ queryKey: ['gh'] }); onOk(e); },
  });
  const txt = (k: Campo, label: string, opts: { required?: boolean; type?: string; max?: number } = {}) => (
    <Field label={label} required={opts.required}>
      <Input type={opts.type ?? 'text'} value={f[k]} maxLength={opts.max} onChange={(e) => set(k)(e.target.value)} />
    </Field>
  );
  const requeridos = f.documento && f.primernombre && f.primerapellido;
  return (
    <Modal titulo={empleado?.idempleado ? `Editar hoja de vida · ${empleado.nombrecompleto}` : 'Nuevo empleado'} onClose={onClose} ancho={900}>
      {guardar.error && <Alerta msg={{ tipo: 'err', texto: errorMsg(guardar.error, 'No se pudo guardar') }} />}
      <Titulo t="Identificación" />
      <Grid cols={4}>
        <Field label="Tipo de documento" required>
          <Select value={f.tipodocumento} onChange={set('tipodocumento')} opciones={cat.data?.tiposDocumento ?? ['CC']} />
        </Field>
        {txt('documento', 'Número de documento', { required: true, max: 20 })}
        {txt('fechaexpedicion', 'Fecha de expedición', { type: 'date' })}
        {txt('fechanacimiento', 'Fecha de nacimiento', { type: 'date' })}
        {txt('primernombre', 'Primer nombre', { required: true, max: 60 })}
        {txt('otrosnombres', 'Otros nombres', { max: 60 })}
        {txt('primerapellido', 'Primer apellido', { required: true, max: 60 })}
        {txt('segundoapellido', 'Segundo apellido', { max: 60 })}
        <Field label="Sexo"><Select value={f.sexo} onChange={set('sexo')} vacio="—" opciones={[{ value: 'M', label: 'Masculino' }, { value: 'F', label: 'Femenino' }, { value: 'O', label: 'Otro' }]} /></Field>
        <Field label="Estado civil"><Select value={f.estadocivil} onChange={set('estadocivil')} vacio="—" opciones={['SOLTERO', 'CASADO', 'UNION_LIBRE', 'SEPARADO', 'DIVORCIADO', 'VIUDO']} /></Field>
        <Field label="Grupo sanguíneo"><Select value={f.gruposanguineo} onChange={set('gruposanguineo')} vacio="—" opciones={['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => ({ value: g, label: g }))} /></Field>
        <Field label="Foto"><SubirArchivo value={f.fotourl} onChange={(u) => set('fotourl')(u ?? '')} idempleado={empleado?.idempleado} etiquetaBtn="Cargar foto" /></Field>
      </Grid>
      <Titulo t="Contacto" />
      <Grid cols={4}>
        {txt('correo', 'Correo', { type: 'email', max: 150 })}
        {txt('telefono', 'Teléfono', { max: 30 })}
        <Field label="Ciudad">
          <Select value={f.idciudad} onChange={set('idciudad')} vacio="—" opciones={(ciudades.data ?? []).map((c) => ({ value: c.idciudad, label: c.nombre }))} />
        </Field>
        {txt('direccion', 'Dirección', { max: 200 })}
      </Grid>
      <Titulo t="Seguridad social" />
      <Grid cols={5}>
        {txt('eps', 'EPS', { max: 80 })}
        {txt('afp', 'Fondo de pensiones', { max: 80 })}
        {txt('fondocesantias', 'Fondo de cesantías', { max: 80 })}
        {txt('cajacompensacion', 'Caja de compensación', { max: 80 })}
        {txt('arl', 'ARL', { max: 80 })}
      </Grid>
      <Titulo t="Cuenta para el pago" />
      <Grid cols={3}>
        {txt('banco', 'Banco', { max: 80 })}
        <Field label="Tipo de cuenta"><Select value={f.tipocuenta} onChange={set('tipocuenta')} vacio="—" opciones={['AHORROS', 'CORRIENTE', 'NOMINA']} /></Field>
        {txt('numerocuenta', 'Número de cuenta', { max: 30 })}
      </Grid>
      <Field label="Observaciones"><TextoLargo value={f.observaciones} maxLength={2000} onChange={(e) => set('observaciones')(e.target.value)} /></Field>
      {!empleado?.idempleado && <p style={{ fontSize: 12, color: '#64748b' }}>Si existe una cuenta de la plataforma con el mismo documento, se vincula automáticamente para el autoservicio.</p>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
        <Btn variant="secondary" onClick={onClose}>Cancelar</Btn>
        <Btn icon="save" disabled={guardar.isPending || !requeridos} onClick={() => guardar.mutate()}>{guardar.isPending ? 'Guardando…' : 'Guardar'}</Btn>
      </div>
    </Modal>
  );
}
