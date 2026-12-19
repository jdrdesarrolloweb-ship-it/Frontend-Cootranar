import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { gh, type EmpleadoFila, type Paginado } from '../../../infrastructure/services/gestionHumanaApi';
import { ROUTES } from '../../../shared/constants';
import {
  Card, Btn, Tabla, Paginador, Alerta, useMensaje, Encabezado, Estado, Select, Input, useAreas, usePuedeGestionar, etiqueta, fd,
  exportarExcel, hoyCO,
} from './ghUi';
import { EmpleadoForm } from './EmpleadoForm';

/** Años y meses desde el ingreso. */
const antiguedad = (ingreso: string | null) => {
  if (!ingreso) return '—';
  const [a, b] = [String(ingreso).slice(0, 10), hoyCO()].map((x) => x.split('-').map(Number));
  const meses = Math.max(0, (b[0] - a[0]) * 12 + b[1] - a[1] - (b[2] < a[2] ? 1 : 0));
  return meses >= 12 ? `${Math.floor(meses / 12)} a ${meses % 12} m` : `${meses} m`;
};

/** Listado de hojas de vida con filtros, creación e importación desde las cuentas de la plataforma. */
export const EmpleadosGhPage = () => {
  const nav = useNavigate();
  const qc = useQueryClient();
  const puede = usePuedeGestionar();
  const m = useMensaje();
  const [params, setParams] = useSearchParams();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('ACTIVO');
  const [idarea, setIdarea] = useState('');
  const [semaforo, setSemaforo] = useState(params.get('semaforo') ?? '');
  const [page, setPage] = useState(1);
  const [nuevo, setNuevo] = useState(params.get('nuevo') === '1');
  const areas = useAreas();
  useEffect(() => { const t = setTimeout(() => { setQ(texto.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [texto]);

  const lista = useQuery({
    queryKey: ['gh', 'empleados', q, estado, idarea, semaforo, page],
    queryFn: () => gh.get<Paginado<EmpleadoFila>>('/empleados', { q, estado, idarea, semaforo, page, limit: 25 }),
  });
  const importar = useMutation({
    mutationFn: () => gh.post<{ creados: number; omitidos: { idusuario: number; motivo: string }[] }>('/empleados/importar-usuarios'),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ['gh'] });
      m.ok(`${r.creados} hoja(s) de vida creada(s) desde las cuentas de la plataforma${r.omitidos.length ? `; ${r.omitidos.length} omitida(s) por datos incompletos o documento repetido` : ''}. Complete sus datos y regístreles el contrato.`);
    },
    onError: (e) => m.err(e),
  });
  const exportar = async () => {
    const todos = await gh.get<Paginado<EmpleadoFila>>('/empleados', { q, estado, idarea, semaforo, limit: 200 });
    await exportarExcel('empleados', [{
      nombre: 'Empleados', filas: todos.items.map((e) => ({
        Tipo: e.tipodocumento, Documento: e.documento, Nombre: e.nombrecompleto, Correo: e.correo ?? '', Teléfono: e.telefono ?? '',
        Estado: etiqueta(e.estado), Área: e.area ?? '', Cargo: e.cargo ?? '', Contrato: e.numerocontrato ?? '',
        'Tipo de contrato': e.tipocontrato ? etiqueta(e.tipocontrato) : '', Ingreso: e.fechaingreso ? fd(e.fechaingreso) : '',
        'Fin de contrato': e.fechafincontrato ? fd(e.fechafincontrato) : '', 'Cuenta plataforma': e.idusuario ? 'Sí' : 'No', Antigüedad: antiguedad(e.fechaingreso), Documentos: e.semaforo ? etiqueta(e.semaforo) : '',
      })),
    }]);
  };
  const cerrarNuevo = () => {
    setNuevo(false);
    if (params.get('nuevo')) { const p = new URLSearchParams(params); p.delete('nuevo'); setParams(p, { replace: true }); }
  };
  const d = lista.data;

  return (
    <Layout>
      <Encabezado icono="badge" titulo="Hojas de vida" subtitulo="Personal de la cooperativa: datos, contratos, documentos y vacaciones">
        <Btn variant="secondary" icon="download" onClick={exportar}>Excel</Btn>
        {puede && <Btn variant="secondary" icon="group_add" disabled={importar.isPending}
          title="Crea la hoja de vida de las cuentas con rol de personal (taquilleros, conductores…) que aún no la tienen"
          onClick={() => { if (window.confirm('¿Crear las hojas de vida del personal que ya tiene cuenta en la plataforma?')) importar.mutate(); }}>
          {importar.isPending ? 'Importando…' : 'Importar desde usuarios'}
        </Btn>}
        {puede && <Btn icon="person_add" onClick={() => setNuevo(true)}>Nuevo empleado</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ flex: '1 1 260px' }}><Input placeholder="Buscar por nombre, documento o correo…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div style={{ width: 180 }}>
            <Select value={estado} onChange={(v) => { setEstado(v); setPage(1); }} vacio="Todos los estados" opciones={['ACTIVO', 'SIN_CONTRATO', 'RETIRADO']} />
          </div>
          <div style={{ width: 200 }}>
            <Select value={idarea} onChange={(v) => { setIdarea(v); setPage(1); }} vacio="Todas las áreas" opciones={(areas.data ?? []).map((a) => ({ value: a.idarea, label: a.nombre }))} />
          </div>
          <div style={{ width: 200 }}>
            <Select value={semaforo} onChange={(v) => { setSemaforo(v); setPage(1); }} vacio="Documentos: todos" opciones={['ROJO', 'AMARILLO', 'VERDE']} />
          </div>
        </div>
        {lista.error && <Alerta msg={{ tipo: 'err', texto: 'No se pudo cargar el personal' }} />}
        <Tabla cargando={lista.isLoading} filas={d?.items ?? []} clave={(e) => e.idempleado} onFila={(e) => nav(`${ROUTES.GH_EMPLEADOS}/${e.idempleado}`)}
          vacio={estado === 'ACTIVO' ? 'No hay empleados activos con este filtro. Revise “Sin contrato” o importe desde usuarios.' : 'Sin resultados'}
          columnas={[
            { label: 'Empleado', render: (e) => <><b>{e.nombrecompleto}</b><div style={{ fontSize: 11.5, color: '#64748b' }}>{e.tipodocumento} {e.documento}</div></> },
            { label: 'Cargo', render: (e) => e.cargo ? <>{e.cargo}<div style={{ fontSize: 11.5, color: '#64748b' }}>{e.area}</div></> : '—' },
            { label: 'Contrato', render: (e) => e.numerocontrato ? <>{e.numerocontrato}<div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(e.tipocontrato)}</div></> : '—' },
            { label: 'Ingreso', render: (e) => <>{fd(e.fechaingreso)}{e.fechaingreso && <div style={{ fontSize: 11.5, color: '#64748b' }}>{antiguedad(e.fechaingreso)}</div>}</> },
            { label: 'Fin', render: (e) => e.fechafincontrato ? fd(e.fechafincontrato) : e.idcontrato ? 'Indefinido' : '—' },
            { label: 'Contacto', render: (e) => <span style={{ fontSize: 12 }}>{e.telefono ?? ''}<br />{e.correo ?? ''}</span> },
            { label: 'Cuenta', align: 'center', render: (e) => <span className="material-symbols-outlined" title={e.idusuario ? 'Tiene cuenta (autoservicio)' : 'Sin cuenta de la plataforma'} style={{ fontSize: 18, color: e.idusuario ? '#15803d' : '#cbd5e1' }}>{e.idusuario ? 'verified_user' : 'no_accounts'}</span> },
            { label: 'Documentos', render: (e) => e.semaforo ? <Estado v={e.semaforo} /> : '—' },
            { label: 'Estado', render: (e) => <Estado v={e.situacion ?? e.estado} /> },
          ]} />
        {d && <Paginador pagina={d.paginacion.paginaActual} totalPaginas={d.paginacion.totalPaginas} total={d.paginacion.total} onCambio={setPage} />}
      </Card>
      {nuevo && <EmpleadoForm onClose={cerrarNuevo} onOk={(e) => { cerrarNuevo(); nav(`${ROUTES.GH_EMPLEADOS}/${e.idempleado}`); }} />}
    </Layout>
  );
};
