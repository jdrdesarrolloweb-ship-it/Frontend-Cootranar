import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { ROUTES } from '../../../shared/constants';
import { gh, type Contrato, type Paginado } from '../../../infrastructure/services/gestionHumanaApi';
import {
  Card, Btn, Tabla, Paginador, Alerta, useMensaje, Encabezado, Estado, Select, Input, useCatalogos, usePuedeGestionar,
  etiqueta, fd, money, hoyCO, exportarExcel,
} from './ghUi';
import { NuevoContratoModal, ContratoDetalleModal, POR_APROBAR } from './ContratoModales';

/** Contratos laborales: vigentes, por vencer, terminados; creación, otrosí, prórroga y terminación. */
export const ContratosGhPage = () => {
  const puede = usePuedeGestionar();
  const cat = useCatalogos();
  const m = useMensaje();
  const [texto, setTexto] = useState('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState('VIGENTE');
  const [tipo, setTipo] = useState('');
  const [vencen, setVencen] = useState('');
  const nav = useNavigate();
  const [page, setPage] = useState(1);
  const [nuevo, setNuevo] = useState(false);
  const [ver, setVer] = useState<{ id: number; avisos?: string[] } | null>(null);
  useEffect(() => { const t = setTimeout(() => { setQ(texto.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [texto]);

  const vencenantes = vencen ? (() => { const d = new Date(`${hoyCO()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + Number(vencen)); return d.toISOString().slice(0, 10); })() : undefined;
  const filtros = { q, estado: vencen ? 'VIGENTE' : estado, tipo, vencenantes };
  const lista = useQuery({
    queryKey: ['gh', 'contratos', filtros, page],
    queryFn: () => gh.get<Paginado<Contrato & { idempleado: number }>>('/contratos', { ...filtros, page, limit: 25 }),
  });
  const exportar = async () => {
    const todos = await gh.get<Paginado<Contrato>>('/contratos', { ...filtros, limit: 200 });
    await exportarExcel('contratos', [{
      nombre: 'Contratos', filas: todos.items.map((k) => ({
        Número: k.numero, Documento: k.documento, Empleado: k.empleado, Cargo: k.cargo, Área: k.area, Tipo: etiqueta(k.tipo),
        Jornada: etiqueta(k.jornada), Salario: Number(k.salario), Integral: k.salariointegral ? 'Sí' : 'No', Inicio: fd(k.fechainicio),
        Fin: k.fechafin ? fd(k.fechafin) : 'Indefinido', 'Fin prueba': k.fechafinprueba ? fd(k.fechafinprueba) : '', Estado: etiqueta(k.estado),
        Terminación: k.fechaterminacion ? fd(k.fechaterminacion) : '', Motivo: k.motivoterminacion ? etiqueta(k.motivoterminacion) : '',
      })),
    }]);
  };
  const d = lista.data;
  return (
    <Layout>
      <Encabezado icono="contract" titulo="Contratos" subtitulo="Contratos laborales, otrosíes, prórrogas y terminaciones">
        <Btn variant="secondary" icon="event_upcoming" onClick={() => nav(ROUTES.GH_VENCIMIENTOS)}>Vencimientos</Btn>
        <Btn variant="secondary" icon="description" onClick={() => nav(ROUTES.GH_PLANTILLAS)}>Plantillas</Btn>
        <Btn variant="secondary" icon="download" onClick={exportar}>Excel</Btn>
        {puede && <Btn icon="add" onClick={() => setNuevo(true)}>Nuevo contrato</Btn>}
      </Encabezado>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ flex: '1 1 240px' }}><Input placeholder="Número, documento o nombre…" value={texto} onChange={(e) => setTexto(e.target.value)} /></div>
          <div style={{ width: 160 }}>
            <Select value={vencen ? 'VIGENTE' : estado} disabled={!!vencen} onChange={(v) => { setEstado(v); setPage(1); }} vacio="Todos" opciones={['VIGENTE', 'TERMINADO', 'ANULADO']} />
          </div>
          <div style={{ width: 190 }}>
            <Select value={tipo} onChange={(v) => { setTipo(v); setPage(1); }} vacio="Todos los tipos" opciones={cat.data?.tiposContrato ?? []} />
          </div>
          <div style={{ width: 200 }}>
            <Select value={vencen} onChange={(v) => { setVencen(v); setPage(1); }} vacio="Cualquier vencimiento"
              opciones={[{ value: '0', label: 'Ya vencidos' }, { value: '30', label: 'Vencen en 30 días' }, { value: '60', label: 'Vencen en 60 días' }, { value: '90', label: 'Vencen en 90 días' }]} />
          </div>
        </div>
        <Tabla cargando={lista.isLoading} filas={d?.items ?? []} clave={(k) => k.idcontrato} onFila={(k) => setVer({ id: k.idcontrato })}
          columnas={[
            { label: 'Número', render: (k) => <b>{k.numero}</b> },
            { label: 'Empleado', render: (k) => <>{k.empleado}<div style={{ fontSize: 11.5, color: '#64748b' }}>{k.documento}</div></> },
            { label: 'Cargo', render: (k) => <>{k.cargo}<div style={{ fontSize: 11.5, color: '#64748b' }}>{k.area}</div></> },
            { label: 'Tipo', render: (k) => etiqueta(k.tipo) },
            { label: 'Salario', align: 'right', render: (k) => money(k.salario) },
            { label: 'Inicio', render: (k) => fd(k.fechainicio) },
            { label: 'Fin', render: (k) => {
              if (k.estado === 'TERMINADO') return <>{fd(k.fechaterminacion)}<div style={{ fontSize: 11.5, color: '#64748b' }}>{etiqueta(k.motivoterminacion)}</div></>;
              if (!k.fechafin) return 'Indefinido';
              const v = String(k.fechafin).slice(0, 10);
              return <span style={{ color: k.estado === 'VIGENTE' && v < hoyCO() ? '#b91c1c' : undefined, fontWeight: k.estado === 'VIGENTE' && v < hoyCO() ? 700 : 400 }}>{fd(v)}</span>;
            } },
            { label: 'Estado', render: (k) => <><Estado v={k.estado} />{k.estado === 'VIGENTE' && k.fechafirma === null && <div style={{ fontSize: 11.5, color: '#b91c1c' }}>Sin firma</div>}</> },
          ]} />
        {d && <Paginador pagina={d.paginacion.paginaActual} totalPaginas={d.paginacion.totalPaginas} total={d.paginacion.total} onCambio={setPage} />}
      </Card>
      {nuevo && <NuevoContratoModal onClose={() => setNuevo(false)} onOk={(k) => { setNuevo(false); if (k.pendiente) { m.ok(POR_APROBAR); return; } m.ok(`Contrato ${k.numero} creado`); setVer({ id: k.idcontrato, avisos: k.avisos }); }} />}
      {ver && <ContratoDetalleModal id={ver.id} avisosIniciales={ver.avisos} onClose={() => setVer(null)} />}
    </Layout>
  );
};
