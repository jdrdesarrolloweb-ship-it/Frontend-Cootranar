import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { cont } from '../../../infrastructure/services/contabilidadApi';
import { Alerta, Btn, Card, CardHeader, Field, Tabla, hoyCO, imprimirDocumento, inputStyle, useMensaje } from './contUi';
import { htmlCertificado220, htmlDesprendibles } from './NominaCompleta';

/**
 * Autoservicio del empleado (Mi perfil › Mi nómina): sus desprendibles de pago de las nóminas causadas
 * y su certificado de ingresos y retenciones. El backend une al usuario con su tercero de nómina;
 * si la cuenta no está vinculada a un empleado responde 404 con el motivo.
 */
const MESES = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export function MiNomina() {
  const m = useMensaje();
  const q = useQuery({ queryKey: ['cont', 'mi-nomina', 'desprendibles'], queryFn: () => cont.get<any[]>('/mi/nomina/desprendibles'), retry: false });
  const hoy = hoyCO();
  // Antes de abril normalmente se pide el certificado del año anterior.
  const [anio, setAnio] = useState(String(Number(hoy.slice(0, 4)) - (Number(hoy.slice(5, 7)) < 4 ? 1 : 0)));
  const [cargando, setCargando] = useState<string | null>(null);

  const desprendible = async (n: any) => {
    setCargando(`d${n.idnomina}`);
    try {
      const d = await cont.get<any>(`/mi/nomina/desprendibles/${n.idnomina}`);
      imprimirDocumento(`Desprendible ${d.nomina.periodo}`, htmlDesprendibles(d));
    } catch (e) { m.err(e); } finally { setCargando(null); }
  };
  const certificado = async () => {
    setCargando('cert');
    try {
      const c = await cont.get<any>(`/mi/nomina/certificado-ingresos/${anio}`);
      imprimirDocumento(`Certificado de ingresos y retenciones ${anio}`, htmlCertificado220(c));
    } catch (e) { m.err(e); } finally { setCargando(null); }
  };

  if (q.isError) {
    return (
      <Card style={{ padding: 24 }}>
        <CardHeader icon="payments" title="Mi nómina" />
        <p style={{ padding: '0 20px 10px', fontSize: 13.5, color: '#475569' }}>{(q.error as Error)?.message || 'No se pudo consultar tu nómina.'}</p>
        <p style={{ padding: '0 20px', fontSize: 12.5, color: '#64748b' }}>Si eres empleado de la cooperativa, pide a Gestión Humana que vincule tu usuario con tu hoja de vida.</p>
      </Card>
    );
  }
  return (
    <>
      <Alerta msg={m.msg} onClose={m.cerrar} />
      <Card>
        <CardHeader icon="payments" title="Mis desprendibles de pago" />
        <Tabla cargando={q.isLoading} filas={q.data ?? []} clave={(n: any) => n.idnomina} vacio="Aún no tienes nóminas pagadas" columnas={[
          { label: 'Período', render: (n: any) => `${MESES[Number(n.mes)] ?? n.mes} ${n.anio}` },
          { label: 'Nómina', render: (n: any) => n.descripcion ?? '' },
          { label: 'Fecha de pago', render: (n: any) => (n.fechapago ? String(n.fechapago).slice(0, 10) : '—') },
          { label: '', align: 'right', render: (n: any) => (
            <Btn small variant="secondary" icon="print" disabled={cargando === `d${n.idnomina}`} onClick={() => desprendible(n)}>
              {cargando === `d${n.idnomina}` ? 'Abriendo…' : 'Ver e imprimir'}
            </Btn>) },
        ]} />
      </Card>
      <Card style={{ marginTop: 14 }}>
        <CardHeader icon="workspace_premium" title="Certificado de ingresos y retenciones" />
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '0 20px 18px', flexWrap: 'wrap' }}>
          <Field label="Año gravable">
            <input type="number" min={2000} max={Number(hoy.slice(0, 4))} value={anio} onChange={(e) => setAnio(e.target.value)} style={{ ...inputStyle, width: 120 }} />
          </Field>
          <Btn icon="print" disabled={!/^\d{4}$/.test(anio) || cargando === 'cert'} onClick={certificado}>{cargando === 'cert' ? 'Generando…' : 'Generar certificado'}</Btn>
        </div>
      </Card>
    </>
  );
}
