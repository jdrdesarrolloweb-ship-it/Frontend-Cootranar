import { Fragment, useState, useEffect, useCallback, useRef } from 'react';
import { vehiculosApi, propietariosApi, tiposBusApi, tiposServicioApi, aseguradorasApi } from '../../../infrastructure/services/vehiculosApi';
import { conductoresApi } from '../../../infrastructure/services/conductoresApi';
import DisenadorAsientos from './DisenadorAsientos';
import gsap from 'gsap';
import { DatePicker } from '@/components/ui/date-picker';
import busCootranarSide from '../../../assets/bus-cootranar-side.png';

const PASOS_BUS = ['Propietario', 'Vehículo', 'Asientos', 'Documentos', 'Pólizas', 'Conductores'];
const PASOS_FURGON = ['Propietario', 'Vehículo', 'Documentos', 'Pólizas', 'Conductores'];
// Shared inline style constants
const IS: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '12px 16px',
  border: '1.5px solid #e2e8f0', borderRadius: '8px', fontSize: '14px',
  color: '#1e293b', backgroundColor: 'white', fontFamily: 'inherit', outline: 'none',
  transition: 'border-color 0.15s',
};
const LB: React.CSSProperties = {
  display: 'block', fontSize: '11px', fontWeight: 700, color: '#64748b',
  textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '6px',
};
const REQ: React.CSSProperties = { color: '#ef4444', marginLeft: '2px' };
const FLD: React.FC<React.PropsWithChildren<{}>> = ({ children }) => (
  <div style={{ display: 'flex', flexDirection: 'column' }}>{children}</div>
);
const onFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
  (e.currentTarget.style.borderColor = '#0D3B8E');
const onBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) =>
  (e.currentTarget.style.borderColor = '#e2e8f0');
// Extrae el mensaje de error real devuelto por el backend (axios), con fallback.
const extraerMensajeError = (error: any, fallback: string): string =>
  error?.response?.data?.message || error?.message || fallback;

interface FormularioVehiculoMultiPasoProps {
  onVehiculoCreado: () => void;
  onCancelar: () => void;
  vehiculoId?: string | null; // Si se pasa, entra en modo edición
}

export default function FormularioVehiculoMultiPaso({ onVehiculoCreado, onCancelar, vehiculoId }: FormularioVehiculoMultiPasoProps) {
  const modoEdicion = !!vehiculoId;
  const [pasoActual, setPasoActual] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [cargandoDatos, setCargandoDatos] = useState(modoEdicion);
  const [exitoModal, setExitoModal] = useState<{ show: boolean; mensaje: string }>({ show: false, mensaje: '' });
  // Errores críticos acumulados durante el guardado en modo edición (conductores).
  // Antes estos errores solo se registraban en consola y el usuario nunca los veía.
  const [erroresGuardado, setErroresGuardado] = useState<string[]>([]);

  // Refs para animaciones GSAP
  const contenidoPasoRef = useRef<HTMLDivElement>(null);
  const botonSiguienteRef = useRef<HTMLButtonElement>(null);
  const barraProgresoRef = useRef<HTMLDivElement>(null);

  // Paso 1: Propietario
  const [docPropietario, setDocPropietario] = useState('');
  const [propietario, setPropietario] = useState<any>(null);
  const [buscandoProp, setBuscandoProp] = useState(false);
  const [modoProp, setModoProp] = useState('buscar');
  const [nuevoProp, setNuevoProp] = useState({ 
    nombre: '', apellido: '', tipodocumento: 'CC', documento: '', telefono: '', correo: '' 
  });

  // Tipo de vehículo: BUS (transporte de pasajeros) o FURGON (encomiendas).
  // Determina qué campos/pasos se muestran (asientos, categoría comercial, etc).
  const [tipoVehiculo, setTipoVehiculo] = useState<'BUS' | 'FURGON'>('BUS');
  const PASOS = tipoVehiculo === 'FURGON' ? PASOS_FURGON : PASOS_BUS;

  // Paso 2: Vehículo
  const [vehiculo, setVehiculo] = useState({
    idtiposervicio: '', idtipobus: '', placa: '', numeromovil: '', marca: '',
    capacidad: '', cantidadpisos: 1, anio: new Date().getFullYear(), color: '', chasis: '', motor: ''
  });
  const [tiposBus, setTiposBus] = useState<any[]>([]);
  const [tiposServicio, setTiposServicio] = useState<any[]>([]);
  
  const [errorPlaca, setErrorPlaca] = useState<string | null>(null);
  const [validandoPlaca, setValidandoPlaca] = useState(false);
  const [errorNumeroMovil, setErrorNumeroMovil] = useState<string | null>(null);
  const [validandoNumeroMovil, setValidandoNumeroMovil] = useState(false);

  // Paso 3: Asientos
  const [distribucion, setDistribucion] = useState<any>(null);

  // Paso 4: Documentos
  const [documentos, setDocumentos] = useState<any>({
    SOAT: { numerodocumento: '', fechavencimiento: '', archivo: null },
    TECNICOMECANICA: { numerodocumento: '', fechavencimiento: '', archivo: null },
    LICENCIA_TRANSITO: { numerodocumento: '', fechavencimiento: '', archivo: null }
  });

  // Paso 5: Pólizas
  const [polizas, setPolizas] = useState<any>({
    CONTRACTUAL: { idaseguradora: '', codigopoliza: '', fechavencimiento: '', archivo: null },
    EXTRACONTRACTUAL: { idaseguradora: '', codigopoliza: '', fechavencimiento: '', archivo: null }
  });
  const [aseguradoras, setAseguradoras] = useState<any[]>([]);

  // Paso 6: Conductores
  const [conductores, setConductores] = useState<any[]>([]);
  const [conductoresReemplazo, setConductoresReemplazo] = useState<any[]>([]);
  const [docConductor, setDocConductor] = useState('');
  const [buscandoCond, setBuscandoCond] = useState(false);
  const [mostrarFormCond, setMostrarFormCond] = useState(false);
  const [nuevoCond, setNuevoCond] = useState({ 
    nombre: '', apellido: '', tipodocumento: 'CC', documento: '', telefono: '', 
    numerolicencia: '', categorialicencia: '', fechavencimientolicencia: '' 
  });
  const [archivoLicenciaNuevo, setArchivoLicenciaNuevo] = useState<File | null>(null);
  const [esReemplazo, setEsReemplazo] = useState(false);

  // Propietario como conductor
  const [propEsConductor, setPropEsConductor] = useState(false);
  const [propConductorData, setPropConductorData] = useState({ 
    numerolicencia: '', categorialicencia: '', fechavencimientolicencia: '' 
  });
  const [archivoLicenciaProp, setArchivoLicenciaProp] = useState<File | null>(null);
  const [propYaEsConductor, setPropYaEsConductor] = useState(false);

  // IDs de documentos/polizas existentes para poder actualizarlos
  const [idsDocumentos, setIdsDocumentos] = useState<Record<string,string>>({});
  const [idsPolizas, setIdsPolizas] = useState<Record<string,string>>({});
  
  // IDs de conductores originales (para no reasignarlos en edición)
  const [conductoresOriginalesIds, setConductoresOriginalesIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    cargarCatalogos();
  }, []);

  // Cargar datos del vehículo cuando se está en modo edición
  useEffect(() => {
    if (!vehiculoId) {
      setCargandoDatos(false);
      return;
    }
    let isMounted = true;
    const cargarDatosVehiculo = async () => {
      setCargandoDatos(true);
      try {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Tiempo de espera agotado al obtener la información del vehículo.')), 12000)
        );

        const fetchPromise = Promise.all([
          vehiculosApi.obtenerPorId(vehiculoId),
          vehiculosApi.obtenerDocumentos(vehiculoId).catch(() => ({ data: { data: { documentos: [] } } })),
          vehiculosApi.obtenerPolizas(vehiculoId).catch(() => ({ data: { data: { polizas: [] } } })),
          vehiculosApi.obtenerConductores(vehiculoId).catch(() => ({ data: { data: { conductores: [] } } })),
        ]);

        const [resVeh, resDocs, resPols, resConds] = await Promise.race([fetchPromise, timeoutPromise]) as any;
        if (!isMounted) return;

        const v = resVeh.data?.data?.vehiculo || resVeh.data?.data;
        if (!v) throw new Error('No se pudo cargar el vehículo');

        // Paso 2: Datos del vehículo
        setTipoVehiculo(v.tipovehiculo === 'FURGON' ? 'FURGON' : 'BUS');
        setVehiculo({
          idtiposervicio: String(v.idtiposervicio || ''),
          idtipobus: String(v.idtipobus || ''),
          placa: v.placa || '',
          numeromovil: v.numeromovil || '',
          marca: v.marca || '',
          capacidad: String(v.capacidad || ''),
          cantidadpisos: v.cantidadpisos || 1,
          anio: v.anio || new Date().getFullYear(),
          color: v.color || '',
          chasis: v.chasis || '',
          motor: v.motor || '',
        });

        // Paso 1: Propietario
        if (v.idusuariopropietario) {
          setPropietario({
            idusuario: v.idusuariopropietario,
            nombre: v.nombrepropietario || '',
            apellido: v.apellidopropietario || '',
            documento: v.documentopropietario || '',
          });
          setModoProp('encontrado');
        }

        // Paso 3: Asientos
        if (v.distribucionasientos) {
          const dist = typeof v.distribucionasientos === 'string'
            ? JSON.parse(v.distribucionasientos)
            : v.distribucionasientos;
          setDistribucion(dist);
        }

        // Paso 4: Documentos
        const docsRaw = resDocs.data?.data?.documentos || resDocs.data?.documentos || [];
        const nuevosDocs: any = {
          SOAT: { numerodocumento: '', fechavencimiento: '', archivo: null },
          TECNICOMECANICA: { numerodocumento: '', fechavencimiento: '', archivo: null },
          LICENCIA_TRANSITO: { numerodocumento: '', fechavencimiento: '', archivo: null },
        };
        const nuevosIdsDoc: Record<string,string> = {};
        docsRaw.forEach((d: any) => {
          if (nuevosDocs[d.tipodocumento] !== undefined) {
            nuevosDocs[d.tipodocumento] = {
              numerodocumento: d.numerodocumento || '',
              fechavencimiento: d.fechavencimiento ? d.fechavencimiento.substring(0,10) : '',
              archivo: null, // No podemos pre-cargar el archivo, solo la info
              archivoUrlExistente: d.archivourl || null,
            };
            nuevosIdsDoc[d.tipodocumento] = d.iddocumento;
          }
        });
        setDocumentos(nuevosDocs);
        setIdsDocumentos(nuevosIdsDoc);

        // Paso 5: Pólizas
        const polsRaw = resPols.data?.data?.polizas || resPols.data?.polizas || [];
        const nuevasPols: any = {
          CONTRACTUAL: { idaseguradora: '', codigopoliza: '', fechavencimiento: '', archivo: null },
          EXTRACONTRACTUAL: { idaseguradora: '', codigopoliza: '', fechavencimiento: '', archivo: null },
        };
        const nuevosIdsPoliza: Record<string,string> = {};
        polsRaw.forEach((p: any) => {
          if (nuevasPols[p.tipopoliza] !== undefined) {
            nuevasPols[p.tipopoliza] = {
              idaseguradora: String(p.idaseguradora || ''),
              codigopoliza: p.codigopoliza || '',
              fechavencimiento: p.fechavencimiento ? p.fechavencimiento.substring(0,10) : '',
              archivo: null,
              archivoUrlExistente: p.archivourl || null,
            };
            nuevosIdsPoliza[p.tipopoliza] = p.idpoliza;
          }
        });
        setPolizas(nuevasPols);
        setIdsPolizas(nuevosIdsPoliza);

        // Paso 6: Conductores (separar principales y reemplazo)
        const condsRaw = resConds.data?.data?.conductores || resConds.data?.conductores || [];
        const principales = condsRaw.filter((c: any) => !c.esremplazo).map((c: any) => ({ ...c, esNuevo: false }));
        const reemplazos = condsRaw.filter((c: any) => c.esremplazo).map((c: any) => ({ ...c, esNuevo: false }));
        setConductores(principales);
        setConductoresReemplazo(reemplazos);
        
        // Guardar los IDs de todos los conductores originales
        const idsOriginales = new Set<number>();
        condsRaw.forEach((c: any) => {
          if (c.idusuario) {
            idsOriginales.add(c.idusuario);
          }
        });
        setConductoresOriginalesIds(idsOriginales);

      } catch (err: any) {
        if (!isMounted) return;
        console.error('Error al cargar datos del vehículo:', err);
        alert('Error al cargar datos del vehículo: ' + (err.message || 'Error desconocido'));
        onCancelar();
      } finally {
        if (isMounted) {
          setCargandoDatos(false);
        }
      }
    };
    cargarDatosVehiculo();
    return () => { isMounted = false; };
  }, [vehiculoId]);

  const cargarCatalogos = async () => {
    try {
      const [tb, ts, aseg] = await Promise.all([
        tiposBusApi.obtenerActivos().catch(() => ({ data: { data: { tiposBus: [] } } })),
        tiposServicioApi.obtenerActivos().catch(() => ({ data: { data: { tiposServicio: [] } } })),
        aseguradorasApi.obtenerActivas().catch(() => ({ data: { data: { aseguradoras: [] } } }))
      ]);
      setTiposBus(tb.data.data?.tiposBus || tb.data.data?.tiposbus || []);
      setTiposServicio(ts.data.data?.tiposServicio || ts.data.data?.tiposservicio || []);
      setAseguradoras(aseg.data.data?.aseguradoras || []);
    } catch (err) { 
      console.error('Error cargando catálogos:', err); 
    }
  };

  const handleValidarPlaca = async (val: string) => {
    const placaLimpia = val.trim().toUpperCase();
    if (!placaLimpia) {
      setErrorPlaca('La placa es obligatoria.');
      return;
    }
    setValidandoPlaca(true);
    setErrorPlaca(null);
    try {
      const res = await vehiculosApi.verificarExistePlaca(placaLimpia, vehiculoId || undefined);
      if (res.data.success && res.data.data.existe) {
        setErrorPlaca('Esta placa ya está registrada en el sistema.');
      }
    } catch (err: any) {
      console.error('Error validando placa:', err);
    } finally {
      setValidandoPlaca(false);
    }
  };

  const handleValidarNumeroMovil = async (val: string) => {
    const movilLimpio = val.trim();
    if (!movilLimpio) {
      setErrorNumeroMovil('El número móvil es obligatorio.');
      return;
    }
    setValidandoNumeroMovil(true);
    setErrorNumeroMovil(null);
    try {
      const res = await vehiculosApi.verificarExisteNumeroMovil(movilLimpio, vehiculoId || undefined);
      if (res.data.success && res.data.data.existe) {
        setErrorNumeroMovil('Este número móvil ya está en uso.');
      }
    } catch (err: any) {
      console.error('Error validando número móvil:', err);
    } finally {
      setValidandoNumeroMovil(false);
    }
  };

  const buscarPropietario = useCallback(async (doc?: string) => {
    const d = (doc || docPropietario).trim();
    if (!d || d.length < 5) return;
    setBuscandoProp(true);
    try {
      const res = await propietariosApi.obtenerPorDocumento(d);
      if (res.data.success && res.data.data.propietario) {
        setPropietario(res.data.data.propietario);
        setModoProp('encontrado');
        try {
          const resCond = await conductoresApi.obtenerPorDocumento(d);
          setPropYaEsConductor(resCond.data.success && resCond.data.data.conductor);
        } catch { setPropYaEsConductor(false); }
      } else {
        setPropietario(null);
        setModoProp('crear');
        setNuevoProp(prev => ({ ...prev, documento: d }));
      }
    } catch {
      setPropietario(null);
      setModoProp('crear');
      setNuevoProp(prev => ({ ...prev, documento: d }));
    } finally { setBuscandoProp(false); }
  }, [docPropietario]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (docPropietario.trim().length >= 5) buscarPropietario();
    }, 600);
    return () => clearTimeout(timeout);
  }, [docPropietario, buscarPropietario]);

  const crearPropietario = async () => {
    try {
      const res = await propietariosApi.crear(nuevoProp);
      setPropietario(res.data.data.propietario);
      setModoProp('encontrado');
      setPropYaEsConductor(false);
    } catch (err: any) { 
      alert(err.response?.data?.message || 'Error al crear propietario'); 
    }
  };

  const limpiarPropietario = () => { 
    setPropietario(null); 
    setDocPropietario(''); 
    setModoProp('buscar'); 
    setPropEsConductor(false); 
    setPropYaEsConductor(false); 
  };

  const buscarConductor = async () => {
    const d = docConductor.trim();
    if (!d) return;
    setBuscandoCond(true);
    setMostrarFormCond(false);
    try {
      const res = await conductoresApi.obtenerPorDocumento(d);
      if (res.data.success && res.data.data.conductor) {
        const c = res.data.data.conductor;
        const yaAsignado = conductores.find(x => (x.idusuario || x.documento) === (c.idusuario || c.documento)) ||
                          conductoresReemplazo.find(x => (x.idusuario || x.documento) === (c.idusuario || c.documento));
        if (yaAsignado) {
          alert('Este conductor ya está asignado');
        } else {
          if (esReemplazo) {
            setConductoresReemplazo(prev => [...prev, { ...c, esNuevo: false }]);
          } else {
            setConductores(prev => [...prev, { ...c, esNuevo: false }]);
          }
          setDocConductor('');
          setEsReemplazo(false);
        }
      } else {
        setMostrarFormCond(true);
        setNuevoCond(prev => ({ ...prev, documento: d }));
      }
    } catch {
      setMostrarFormCond(true);
      setNuevoCond(prev => ({ ...prev, documento: d }));
    } finally { setBuscandoCond(false); }
  };

  const agregarConductorNuevo = () => {
    if (!nuevoCond.nombre || !nuevoCond.apellido || !nuevoCond.numerolicencia || 
        !nuevoCond.categorialicencia || !nuevoCond.fechavencimientolicencia) {
      alert('Complete todos los campos obligatorios del conductor');
      return;
    }
    if (!archivoLicenciaNuevo) {
      alert('Debe adjuntar el archivo de la licencia');
      return;
    }
    
    const conductorCompleto = { 
      ...nuevoCond, 
      archivoLicencia: archivoLicenciaNuevo, 
      esNuevo: true 
    };
    
    console.log('=== Agregando conductor ===');
    console.log('Es reemplazo:', esReemplazo);
    console.log('Datos del conductor:', conductorCompleto);
    
    if (esReemplazo) {
      setConductoresReemplazo(prev => {
        const nuevaLista = [...prev, conductorCompleto];
        console.log('Nueva lista de conductores reemplazo:', nuevaLista);
        return nuevaLista;
      });
    } else {
      setConductores(prev => {
        const nuevaLista = [...prev, conductorCompleto];
        console.log('Nueva lista de conductores principales:', nuevaLista);
        return nuevaLista;
      });
    }
    setMostrarFormCond(false);
    setDocConductor('');
    setEsReemplazo(false);
    setNuevoCond({ 
      nombre: '', apellido: '', tipodocumento: 'CC', documento: '', telefono: '', 
      numerolicencia: '', categorialicencia: '', fechavencimientolicencia: '' 
    });
    setArchivoLicenciaNuevo(null);
  };

  const handleSubmit = async () => {
    if (errorPlaca || errorNumeroMovil) {
      return alert('Por favor corrija los errores de validación antes de guardar.');
    }
    if (!propietario) return alert('Debe asignar un propietario');
    const totalCond = conductores.length + (propEsConductor ? 1 : 0);
    if (tipoVehiculo === 'BUS') {
      if (!modoEdicion && totalCond < 2) return alert('Debe asignar al menos 2 conductores');
      if (!distribucion) return alert('Debe configurar la distribución de asientos');
    } else {
      if (!modoEdicion && totalCond < 1) return alert('Debe asignar al menos 1 conductor');
    }

    setGuardando(true);
    setErroresGuardado([]);
    const erroresConductores: string[] = [];
    try {
      const esFurgon = tipoVehiculo === 'FURGON';
      const capacidadReal = esFurgon
        ? null
        : (distribucion?.distribucion
            ? distribucion.distribucion.filter((a: any) => !a.vacio && !a.esBano).length
            : parseInt(vehiculo.capacidad));

      // ─── MODO EDICIÓN ──────────────────────────────────────────────
      if (modoEdicion && vehiculoId) {
        // 1. Actualizar datos básicos del vehículo
        await vehiculosApi.actualizar(vehiculoId, {
          ...vehiculo,
          tipovehiculo: tipoVehiculo,
          idtiposervicio: esFurgon ? null : parseInt(vehiculo.idtiposervicio),
          idtipobus: esFurgon ? null : parseInt(vehiculo.idtipobus),
          idusuariopropietario: propietario.idusuario,
          capacidad: capacidadReal,
          cantidadpisos: esFurgon ? null : parseInt(String(vehiculo.cantidadpisos)),
          anio: parseInt(String(vehiculo.anio)),
          distribucionasientos: esFurgon ? null : distribucion,
        });

        // 2. Actualizar documentos (si tienen ID asignado)
        await Promise.all(
          Object.entries(documentos).map(async ([tipo, d]: [string, any]) => {
            const idDoc = idsDocumentos[tipo];
            if (!idDoc) return; // Sin ID no podemos actualizar
            
            // Si hay archivo nuevo, usar FormData
            if (d.archivo) {
              const fd = new FormData();
              fd.append('numerodocumento', d.numerodocumento);
              fd.append('fechavencimiento', d.fechavencimiento);
              fd.append('archivo', d.archivo);
              await vehiculosApi.actualizarDocumento(idDoc, fd).catch(console.error);
            } else {
              // Si no hay archivo, enviar JSON normal
              await vehiculosApi.actualizarDocumento(idDoc, {
                numerodocumento: d.numerodocumento,
                fechavencimiento: d.fechavencimiento
              }).catch(console.error);
            }
          })
        );

        // 3. Actualizar pólizas (si tienen ID asignado)
        await Promise.all(
          Object.entries(polizas).map(async ([tipo, p]: [string, any]) => {
            const idPol = idsPolizas[tipo];
            if (!idPol) return;
            
            // Si hay archivo nuevo, usar FormData
            if (p.archivo) {
              const fd = new FormData();
              fd.append('idaseguradora', p.idaseguradora);
              fd.append('codigopoliza', p.codigopoliza);
              fd.append('fechavencimiento', p.fechavencimiento);
              fd.append('archivo', p.archivo);
              await vehiculosApi.actualizarPoliza(idPol, fd).catch(console.error);
            } else {
              // Si no hay archivo, enviar JSON normal
              await vehiculosApi.actualizarPoliza(idPol, {
                idaseguradora: p.idaseguradora,
                codigopoliza: p.codigopoliza,
                fechavencimiento: p.fechavencimiento
              }).catch(console.error);
            }
          })
        );

        // 4. Conductores principales nuevos (crear y asignar)
        const conductoresNuevosParaCrear = conductores.filter(c => c.esNuevo && !c.idusuario);
        for (const c of conductoresNuevosParaCrear) {
          try {
            // Crear el conductor primero
            const formData = new FormData();
            formData.append('nombre', c.nombre);
            formData.append('apellido', c.apellido);
            formData.append('tipodocumento', c.tipodocumento);
            formData.append('documento', c.documento);
            formData.append('telefono', c.telefono);
            formData.append('numerolicencia', c.numerolicencia);
            formData.append('categorialicencia', c.categorialicencia);
            formData.append('fechavencimientolicencia', c.fechavencimientolicencia);
            if (c.archivoLicencia) {
              formData.append('licencia', c.archivoLicencia);
            }
            
            const resConductor = await conductoresApi.crear(formData);
            const conductorCreado = resConductor.data.data.conductor;
            
            // Asignar al vehículo
            await vehiculosApi.asignarConductor(vehiculoId, conductorCreado.idusuario, false);
          } catch (error: any) {
            const msg = extraerMensajeError(error, 'Error creando/asignando conductor principal');
            console.error('Error creando/asignando conductor principal:', error);
            erroresConductores.push(`No se pudo registrar/asignar al conductor ${c.nombre || ''} ${c.apellido || ''}: ${msg}`);
          }
        }
        
        // 5. Conductores principales existentes (solo asignar si NO estaban originalmente)
        // Filtramos los que ya estaban asignados al vehículo cuando se cargó
        const conductoresExistentesParaAsignar = conductores.filter(c => 
          !c.esNuevo && c.idusuario && !conductoresOriginalesIds.has(c.idusuario)
        );
        for (const c of conductoresExistentesParaAsignar) {
          try {
            await vehiculosApi.asignarConductor(vehiculoId, c.idusuario, false);
          } catch (error: any) {
            const msg = extraerMensajeError(error, 'Error asignando conductor principal existente');
            console.error('Error asignando conductor principal existente:', error);
            erroresConductores.push(`No se pudo asignar al conductor ${c.nombre || ''} ${c.apellido || ''}: ${msg}`);
          }
        }
        
        // 6. Conductores de reemplazo nuevos (crear y asignar)
        const conductoresReemplazoNuevosParaCrear = conductoresReemplazo.filter(c => c.esNuevo && !c.idusuario);
        console.log('=== Creando conductores de reemplazo nuevos ===');
        console.log('Cantidad:', conductoresReemplazoNuevosParaCrear.length);
        console.log('Conductores:', conductoresReemplazoNuevosParaCrear);
        
        for (const c of conductoresReemplazoNuevosParaCrear) {
          try {
            console.log('Creando conductor de reemplazo:', c.nombre, c.apellido);
            // Crear el conductor primero
            const formData = new FormData();
            formData.append('nombre', c.nombre);
            formData.append('apellido', c.apellido);
            formData.append('tipodocumento', c.tipodocumento);
            formData.append('documento', c.documento);
            formData.append('telefono', c.telefono);
            formData.append('numerolicencia', c.numerolicencia);
            formData.append('categorialicencia', c.categorialicencia);
            formData.append('fechavencimientolicencia', c.fechavencimientolicencia);
            if (c.archivoLicencia) {
              formData.append('licencia', c.archivoLicencia);
            }
            
            const resConductor = await conductoresApi.crear(formData);
            const conductorCreado = resConductor.data.data.conductor;
            console.log('Conductor creado:', conductorCreado);
            
            // Asignar al vehículo como reemplazo
            console.log('Asignando conductor al vehículo como reemplazo...');
            await vehiculosApi.asignarConductor(vehiculoId, conductorCreado.idusuario, true);
            console.log('Conductor asignado exitosamente');
          } catch (error: any) {
            const msg = extraerMensajeError(error, 'Error creando/asignando conductor de reemplazo');
            console.error('Error creando/asignando conductor de reemplazo:', error);
            erroresConductores.push(`No se pudo registrar/asignar como reemplazo al conductor ${c.nombre || ''} ${c.apellido || ''}: ${msg}`);
          }
        }
        
        // 7. Conductores de reemplazo existentes (solo asignar si NO estaban originalmente)
        // Filtramos los que ya estaban asignados al vehículo cuando se cargó
        const conductoresReemplazoExistentesParaAsignar = conductoresReemplazo.filter(c => 
          !c.esNuevo && c.idusuario && !conductoresOriginalesIds.has(c.idusuario)
        );
        for (const c of conductoresReemplazoExistentesParaAsignar) {
          try {
            await vehiculosApi.asignarConductor(vehiculoId, c.idusuario, true);
          } catch (error: any) {
            const msg = extraerMensajeError(error, 'Error asignando conductor de reemplazo existente');
            console.error('Error asignando conductor de reemplazo existente:', error);
            erroresConductores.push(`No se pudo asignar como reemplazo al conductor ${c.nombre || ''} ${c.apellido || ''}: ${msg}`);
          }
        }

        // 8. Propietario como conductor: en modo edición este bloque no se
        // procesaba antes (el checkbox "el propietario también es conductor"
        // no tenía ningún efecto al guardar). Si no tiene registro de
        // conductor todavía, se crea (reutilizando el usuario existente); si
        // ya lo tiene, solo se asigna si no estaba ya asignado al vehículo.
        if (propEsConductor && propietario?.idusuario) {
          try {
            if (!propYaEsConductor) {
              const formData = new FormData();
              formData.append('nombre', propietario.nombre || '');
              formData.append('apellido', propietario.apellido || '');
              formData.append('tipodocumento', propietario.tipodocumento || 'CC');
              formData.append('documento', propietario.documento || '');
              formData.append('telefono', propietario.telefono || '');
              formData.append('numerolicencia', propConductorData.numerolicencia);
              formData.append('categorialicencia', propConductorData.categorialicencia);
              formData.append('fechavencimientolicencia', propConductorData.fechavencimientolicencia);
              if (archivoLicenciaProp) formData.append('licencia', archivoLicenciaProp);
              await conductoresApi.crear(formData);
            }
            if (!conductoresOriginalesIds.has(propietario.idusuario)) {
              await vehiculosApi.asignarConductor(vehiculoId, propietario.idusuario, false);
            }
          } catch (error: any) {
            const msg = extraerMensajeError(error, 'Error registrando/asignando propietario como conductor');
            console.error('Error registrando/asignando propietario como conductor:', error);
            erroresConductores.push(`No se pudo registrar/asignar al propietario como conductor: ${msg}`);
          }
        }

        // 9. Desasignar conductores que el usuario quitó de la lista (el
        // botón "X" solo actualizaba el estado local; nunca llamaba al
        // backend). Se hace al final, después de asignar los nuevos, porque
        // el backend exige mantener al menos 1 conductor principal activo
        // en todo momento.
        const idsFinalesEnUI = new Set<number>();
        [...conductores, ...conductoresReemplazo].forEach(c => {
          if (c.idusuario) idsFinalesEnUI.add(c.idusuario);
        });
        if (propEsConductor && propietario?.idusuario) {
          idsFinalesEnUI.add(propietario.idusuario);
        }
        for (const idOriginal of conductoresOriginalesIds) {
          if (!idsFinalesEnUI.has(idOriginal)) {
            try {
              await vehiculosApi.desasignarConductor(vehiculoId, idOriginal);
            } catch (error: any) {
              const msg = extraerMensajeError(error, 'Error desasignando conductor removido');
              console.error('Error desasignando conductor removido:', error);
              erroresConductores.push(`No se pudo quitar al conductor (id ${idOriginal}) del vehículo: ${msg}`);
            }
          }
        }

        // Si hubo errores críticos en conductores, no mostramos el modal de
        // éxito ni cerramos el formulario todavía (antes siempre se mostraba
        // éxito y se cerraba, ocultando fallos reales del backend). El resto
        // de campos (datos básicos, documentos, pólizas) sí se guardó, pero
        // el usuario debe ver el detalle del error antes de salir.
        if (erroresConductores.length > 0) {
          setErroresGuardado(erroresConductores);
          return;
        }

        setExitoModal({ show: true, mensaje: 'El vehículo ha sido actualizado correctamente.' });
        onVehiculoCreado();
        return;
      }

      // ─── MODO CREACIÓN ─────────────────────────────────────────────
      const fd = new FormData();
      
      console.log('=== Estado actual de conductores ===');
      console.log('conductores array:', conductores);
      console.log('conductoresReemplazo array:', conductoresReemplazo);
      
      const conductoresExistentes = conductores.filter(c => !c.esNuevo).map(c => c.idusuario);
      const conductoresNuevos = conductores.filter(c => c.esNuevo).map(c => ({
        nombre: c.nombre, apellido: c.apellido, tipodocumento: c.tipodocumento,
        documento: c.documento, telefono: c.telefono, numerolicencia: c.numerolicencia,
        categorialicencia: c.categorialicencia, fechavencimientolicencia: c.fechavencimientolicencia
      }));

      const conductoresReemplazoExistentes = conductoresReemplazo.filter(c => !c.esNuevo).map(c => c.idusuario);
      const conductoresReemplazoNuevos = conductoresReemplazo.filter(c => c.esNuevo).map(c => ({
        nombre: c.nombre, apellido: c.apellido, tipodocumento: c.tipodocumento,
        documento: c.documento, telefono: c.telefono, numerolicencia: c.numerolicencia,
        categorialicencia: c.categorialicencia, fechavencimientolicencia: c.fechavencimientolicencia
      }));

      const data = {
        vehiculo: {
          ...vehiculo,
          tipovehiculo: tipoVehiculo,
          idtiposervicio: esFurgon ? null : parseInt(vehiculo.idtiposervicio),
          idtipobus: esFurgon ? null : parseInt(vehiculo.idtipobus),
          idusuariopropietario: propietario.idusuario,
          capacidad: capacidadReal,
          cantidadpisos: esFurgon ? null : parseInt(String(vehiculo.cantidadpisos)),
          anio: parseInt(String(vehiculo.anio)),
          distribucionasientos: esFurgon ? null : distribucion
        },
        documentos: Object.entries(documentos).map(([tipo, d]: [string, any]) => ({
          tipodocumento: tipo, numerodocumento: d.numerodocumento, fechavencimiento: d.fechavencimiento
        })),
        polizas: Object.entries(polizas).map(([tipo, p]: [string, any]) => ({
          tipopoliza: tipo, idaseguradora: parseInt(p.idaseguradora), codigopoliza: p.codigopoliza, fechavencimiento: p.fechavencimiento
        })),
        conductores: conductoresExistentes,
        conductoresNuevos,
        conductoresReemplazoIds: conductoresReemplazoExistentes,
        conductoresReemplazoNuevos,
        propietarioConductor: propEsConductor && !propYaEsConductor ? {
          numerolicencia: propConductorData.numerolicencia,
          categorialicencia: propConductorData.categorialicencia,
          fechavencimientolicencia: propConductorData.fechavencimientolicencia
        } : (propEsConductor && propYaEsConductor ? { yaExiste: true } : null)
      };
      
      console.log('=== DEBUG: Datos a enviar ===');
      console.log('Conductores existentes:', conductoresExistentes);
      console.log('Conductores nuevos:', conductoresNuevos);
      console.log('Conductores reemplazo existentes:', conductoresReemplazoExistentes);
      console.log('Conductores reemplazo nuevos:', conductoresReemplazoNuevos);
      console.log('Data completa:', data);
      
      fd.append('data', JSON.stringify(data));

      Object.entries(documentos).forEach(([tipo, d]: [string, any]) => {
        if (d.archivo) fd.append(`documento_${tipo}`, d.archivo);
      });
      Object.entries(polizas).forEach(([tipo, p]: [string, any]) => {
        if (p.archivo) fd.append(`poliza_${tipo}`, p.archivo);
      });
      if (propEsConductor && !propYaEsConductor && archivoLicenciaProp) {
        fd.append('licencia_propietario', archivoLicenciaProp);
      }
      
      console.log('=== Adjuntando archivos de licencias ===');
      conductores.filter(c => c.esNuevo).forEach(c => {
        console.log(`Adjuntando licencia_nuevo_${c.documento}:`, c.archivoLicencia);
        if (c.archivoLicencia) fd.append(`licencia_nuevo_${c.documento}`, c.archivoLicencia);
      });
      conductoresReemplazo.filter(c => c.esNuevo).forEach(c => {
        console.log(`Adjuntando licencia_reemplazo_${c.documento}:`, c.archivoLicencia);
        if (c.archivoLicencia) fd.append(`licencia_reemplazo_${c.documento}`, c.archivoLicencia);
      });

      console.log('=== Enviando al backend ===');
      await vehiculosApi.crear(fd);
      setExitoModal({ show: true, mensaje: 'El vehículo ha sido registrado correctamente en el sistema.' });
      onVehiculoCreado();
    } catch (err: any) { 
      alert(err.response?.data?.message || 'Error al guardar vehículo'); 
    } finally { 
      setGuardando(false); 
    }
  };

  const siguiente = () => {
    if (pasoActual === 1) {
      const camposBusFaltantes = tipoVehiculo === 'BUS' && (!vehiculo.idtiposervicio || !vehiculo.idtipobus || !vehiculo.capacidad);
      if (camposBusFaltantes || !vehiculo.placa || !vehiculo.numeromovil) {
        alert('Complete todos los campos obligatorios del vehículo.');
        return;
      }
      if (errorPlaca) {
        alert('Por favor corrija el error en la placa: ' + errorPlaca);
        return;
      }
      if (errorNumeroMovil) {
        alert('Por favor corrija el error en el número móvil: ' + errorNumeroMovil);
        return;
      }
    }
    setPasoActual(p => Math.min(p + 1, PASOS.length - 1));
  };
  const anterior = () => setPasoActual(p => Math.max(p - 1, 0));

  // Animación cuando cambia el paso
  useEffect(() => {
    if (contenidoPasoRef.current) {
      // Animación de entrada del contenido
      gsap.fromTo(
        contenidoPasoRef.current,
        { opacity: 0, x: 50, scale: 0.98 },
        { opacity: 1, x: 0, scale: 1, duration: 0.5, ease: 'power2.out' }
      );
    }

    // Animar barra de progreso
    if (barraProgresoRef.current) {
      const porcentaje = ((pasoActual + 1) / PASOS.length) * 100;
      gsap.to(barraProgresoRef.current, {
        width: `${porcentaje}%`,
        duration: 0.8,
        ease: 'power2.out'
      });
    }
  }, [pasoActual]);

  // Animación del botón siguiente/guardar
  useEffect(() => {
    if (botonSiguienteRef.current) {
      // Efecto de pulso sutil
      gsap.to(botonSiguienteRef.current, {
        scale: 1.02,
        duration: 0.8,
        repeat: -1,
        yoyo: true,
        ease: 'power1.inOut'
      });
    }
  }, [pasoActual]);

  // ===== RENDER PASOS =====
  const renderPaso1 = () => (
    <div className="space-y-5">
      {/* Selector visual de tipo de vehículo */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs">
        <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
          Seleccione el tipo de vehículo y asocie el propietario
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {([
            { id: 'BUS' as const, titulo: 'Bus de Pasajeros', desc: 'Transporte de pasajeros regular y especial', icono: 'directions_bus' },
            { id: 'FURGON' as const, titulo: 'Furgón de Encomiendas', desc: 'Transporte de carga y mensajería', icono: 'local_shipping' },
          ]).map((op) => {
            const activo = tipoVehiculo === op.id;
            return (
              <button
                key={op.id}
                type="button"
                disabled={modoEdicion}
                onClick={() => setTipoVehiculo(op.id)}
                className={`relative text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 ${
                  activo
                    ? 'border-[#0D3B8E] bg-blue-50/50 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                } ${modoEdicion ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  activo ? 'bg-[#0D3B8E] text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  <span className="material-symbols-outlined text-2xl">{op.icono}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-extrabold m-0 ${activo ? 'text-[#0D3B8E]' : 'text-slate-800'}`}>
                    {op.titulo}
                  </p>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">{op.desc}</p>
                </div>
                {activo && (
                  <span className="w-5 h-5 rounded-full bg-[#0D3B8E] text-white inline-flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[14px]">check</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {modoEdicion && (
          <p className="text-[11px] text-slate-400 mt-2 mb-0">
            El tipo de vehículo no se puede cambiar una vez registrado.
          </p>
        )}
      </div>

      {/* Búsqueda / tarjeta de propietario */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-extrabold text-slate-800 m-0">Propietario del Vehículo</h4>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Busque el propietario por documento (CC o NIT). Si no existe, podrá crearlo aquí mismo.
            </p>
          </div>
        </div>

        {modoProp === 'encontrado' && propietario ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#0D3B8E] text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                  {`${(propietario.nombre || 'P').charAt(0)}${(propietario.apellido || '').charAt(0)}`.toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="m-0 text-sm font-extrabold text-slate-900">
                      {propietario.nombre} {propietario.apellido}
                    </p>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                      Verificado ✓
                    </span>
                  </div>
                  <p className="m-0 mt-0.5 text-xs text-slate-600">
                    Doc: <strong>{propietario.documento}</strong> · Tel: {propietario.telefono || 'N/A'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={limpiarPropietario}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200/70 transition-colors cursor-pointer bg-white"
              >
                <span className="material-symbols-outlined text-base">close</span>
                Cambiar
              </button>
            </div>

            {/* Switch: Propietario también es conductor */}
            <div
              onClick={() => setPropEsConductor(!propEsConductor)}
              className={`p-4 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
                propEsConductor ? 'border-[#0D3B8E]/40 bg-blue-50/40' : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-xl text-[#0D3B8E]">badge</span>
                <span className="text-xs sm:text-sm font-bold text-slate-700 select-none">
                  ¿El propietario también será conductor de este vehículo?
                </span>
              </div>
              <div
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  propEsConductor ? 'bg-[#0D3B8E]' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                    propEsConductor ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </div>

            {propEsConductor && propYaEsConductor && (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-2.5 text-xs font-semibold text-[#0D3B8E]">
                <span className="material-symbols-outlined text-lg">check_circle</span>
                Este propietario ya está registrado como conductor oficial y se asignará automáticamente.
              </div>
            )}

            {propEsConductor && !propYaEsConductor && (
              <div className="p-5 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200">
                  <span className="w-9 h-9 rounded-xl bg-blue-100 text-[#0D3B8E] flex items-center justify-center">
                    <span className="material-symbols-outlined text-lg">badge</span>
                  </span>
                  <div>
                    <p className="m-0 text-sm font-extrabold text-slate-800">Licencia de Conducción del Propietario</p>
                    <p className="m-0 text-xs text-slate-500">Complete los datos obligatorios para habilitarlo como conductor</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FLD>
                    <label style={LB}>Nº Licencia <span style={REQ}>*</span></label>
                    <input
                      type="text"
                      value={propConductorData.numerolicencia}
                      onChange={(e) => setPropConductorData(p => ({ ...p, numerolicencia: e.target.value }))}
                      style={IS}
                      placeholder="Ej: 123456789"
                      onFocus={onFocus} onBlur={onBlur}
                    />
                  </FLD>
                  <FLD>
                    <label style={LB}>Categoría <span style={REQ}>*</span></label>
                    <select
                      value={propConductorData.categorialicencia}
                      onChange={(e) => setPropConductorData(p => ({ ...p, categorialicencia: e.target.value }))}
                      style={{ ...IS, cursor: 'pointer' }}
                      onFocus={onFocus} onBlur={onBlur}
                    >
                      <option value="">Seleccionar...</option>
                      {['A1','A2','B1','B2','B3','C1','C2','C3'].map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </FLD>
                </div>
                <FLD>
                  <label style={LB}>Fecha vencimiento <span style={REQ}>*</span></label>
                  <DatePicker
                    value={propConductorData.fechavencimientolicencia}
                    onChange={(val) => setPropConductorData(p => ({ ...p, fechavencimientolicencia: val }))}
                    inputClassName="h-[44px] text-sm rounded-lg"
                  />
                </FLD>
                <FLD>
                  <label style={LB}>Archivo escaneado <span style={REQ}>*</span></label>
                  {archivoLicenciaProp && (
                    <div className="mb-2 flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 text-xs font-bold text-emerald-700">
                      <span className="material-symbols-outlined text-base">check_circle</span>
                      <span className="truncate">{archivoLicenciaProp.name}</span>
                    </div>
                  )}
                  <label className="flex items-center justify-center gap-2 p-3.5 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer bg-white hover:border-[#0D3B8E] hover:bg-blue-50/40 transition-colors text-xs font-bold text-slate-600">
                    <span className="material-symbols-outlined text-lg text-[#0D3B8E]">upload_file</span>
                    {archivoLicenciaProp ? 'Cambiar Archivo (PDF/IMG)' : 'Seleccionar Archivo (PDF/IMG)'}
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setArchivoLicenciaProp(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                  </label>
                </FLD>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xl pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={docPropietario}
                onChange={(e) => { setDocPropietario(e.target.value); setModoProp('buscar'); }}
                style={{ ...IS, paddingLeft: '44px', paddingRight: '40px', borderRadius: '12px' }}
                placeholder="Buscar propietario por documento (CC, NIT)..."
                onFocus={onFocus}
                onBlur={onBlur}
              />
              {buscandoProp && (
                <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 text-[#0D3B8E] text-xl animate-spin">
                  progress_activity
                </span>
              )}
            </div>

            {modoProp === 'crear' && (
              <div className="p-5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-blue-200/80">
                  <span className="material-symbols-outlined text-[#0D3B8E] text-xl">person_add</span>
                  <p className="m-0 text-sm font-extrabold text-[#0D3B8E]">
                    No encontrado. Crear propietario: {nuevoProp.documento}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FLD>
                    <label style={LB}>Nombre <span style={REQ}>*</span></label>
                    <input type="text" style={IS} placeholder="Ej: Juan" value={nuevoProp.nombre} onChange={(e) => setNuevoProp(p => ({ ...p, nombre: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
                  </FLD>
                  <FLD>
                    <label style={LB}>Apellido <span style={REQ}>*</span></label>
                    <input type="text" style={IS} placeholder="Ej: Pérez" value={nuevoProp.apellido} onChange={(e) => setNuevoProp(p => ({ ...p, apellido: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
                  </FLD>
                  <FLD>
                    <label style={LB}>Teléfono <span style={REQ}>*</span></label>
                    <input type="text" style={IS} placeholder="Ej: 3001234567" value={nuevoProp.telefono} onChange={(e) => setNuevoProp(p => ({ ...p, telefono: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
                  </FLD>
                  <FLD>
                    <label style={LB}>Correo (opcional)</label>
                    <input type="email" style={IS} placeholder="correo@ejemplo.com" value={nuevoProp.correo} onChange={(e) => setNuevoProp(p => ({ ...p, correo: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
                  </FLD>
                </div>
                <button
                  type="button"
                  onClick={crearPropietario}
                  className="w-full py-3 px-5 rounded-xl bg-[#0D3B8E] hover:bg-blue-900 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors border-none cursor-pointer shadow-sm"
                >
                  <span className="material-symbols-outlined text-lg">check</span>
                  Crear y asignar propietario
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const renderPaso2 = () => {
    const tipoBusNombre = tiposBus.find((t) => String(t.idtipobus) === String(vehiculo.idtipobus))?.nombre;
    const tipoServNombre = tiposServicio.find((t) => String(t.idtiposervicio) === String(vehiculo.idtiposervicio))?.nombre;
    const placaValida = vehiculo.placa.trim().length >= 6 && !errorPlaca && !validandoPlaca;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.85fr)] gap-5 items-start">
        {/* Formulario principal */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-2xs space-y-5">
          <div>
            <h4 className="text-sm font-extrabold text-slate-800 m-0">Datos del Vehículo</h4>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Identificación, carrocería y capacidad operativa del {tipoVehiculo === 'FURGON' ? 'furgón' : 'bus'}.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FLD>
              <div className="flex items-center justify-between mb-1.5">
                <label style={{ ...LB, marginBottom: 0 }}>Placa <span style={REQ}>*</span></label>
                {placaValida && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700">
                    ✓ VÁLIDO
                  </span>
                )}
              </div>
              <input
                type="text"
                style={{ ...IS, textTransform: 'uppercase', fontWeight: 700 }}
                value={vehiculo.placa}
                onChange={(e) => {
                  setVehiculo(v => ({ ...v, placa: e.target.value }));
                  setErrorPlaca(null);
                }}
                placeholder="SSQ-957"
                onFocus={onFocus}
                onBlur={async (e) => {
                  onBlur(e);
                  await handleValidarPlaca(e.target.value);
                }}
              />
              {validandoPlaca && (
                <span className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                  Verificando placa...
                </span>
              )}
              {errorPlaca && (
                <span className="text-[11.5px] text-red-500 mt-1 font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  {errorPlaca}
                </span>
              )}
            </FLD>

            <FLD>
              <label style={LB}>Número Móvil <span style={REQ}>*</span></label>
              <input
                type="text"
                style={{ ...IS, fontWeight: 700 }}
                value={vehiculo.numeromovil}
                onChange={(e) => {
                  setVehiculo(v => ({ ...v, numeromovil: e.target.value }));
                  setErrorNumeroMovil(null);
                }}
                placeholder="5775"
                onFocus={onFocus}
                onBlur={async (e) => {
                  onBlur(e);
                  await handleValidarNumeroMovil(e.target.value);
                }}
              />
              {validandoNumeroMovil && (
                <span className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm animate-spin">progress_activity</span>
                  Verificando móvil...
                </span>
              )}
              {errorNumeroMovil && (
                <span className="text-[11.5px] text-red-500 mt-1 font-semibold flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">error</span>
                  {errorNumeroMovil}
                </span>
              )}
            </FLD>
          </div>

          {tipoVehiculo === 'BUS' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FLD>
                <label style={LB}>Tipo de Servicio <span style={REQ}>*</span></label>
                <select style={IS} value={vehiculo.idtiposervicio} onChange={(e) => setVehiculo(v => ({ ...v, idtiposervicio: e.target.value }))} onFocus={onFocus} onBlur={onBlur}>
                  <option value="">Seleccionar...</option>
                  {tiposServicio.map(t => <option key={t.idtiposervicio} value={t.idtiposervicio}>{t.nombre}</option>)}
                </select>
              </FLD>
              <FLD>
                <label style={LB}>Tipo de Bus <span style={REQ}>*</span></label>
                <select style={IS} value={vehiculo.idtipobus} onChange={(e) => setVehiculo(v => ({ ...v, idtipobus: e.target.value }))} onFocus={onFocus} onBlur={onBlur}>
                  <option value="">Seleccionar...</option>
                  {tiposBus.map(t => <option key={t.idtipobus} value={t.idtipobus}>{t.nombre}</option>)}
                </select>
              </FLD>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FLD>
              <label style={LB}>Marca</label>
              <input type="text" style={IS} value={vehiculo.marca} onChange={(e) => setVehiculo(v => ({ ...v, marca: e.target.value }))} placeholder="Ej: Marcopolo" onFocus={onFocus} onBlur={onBlur} />
            </FLD>
            {tipoVehiculo === 'BUS' && (
              <>
                <FLD>
                  <label style={LB}>Capacidad <span style={REQ}>*</span></label>
                  <input type="number" style={IS} value={vehiculo.capacidad} onChange={(e) => setVehiculo(v => ({ ...v, capacidad: e.target.value }))} min="1" placeholder="40" onFocus={onFocus} onBlur={onBlur} />
                </FLD>
                <FLD>
                  <label style={LB}>Pisos</label>
                  <div className="grid grid-cols-2 gap-2 h-[45px]">
                    {[1, 2].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setVehiculo(v => ({ ...v, cantidadpisos: p }))}
                        className={`rounded-lg font-extrabold text-sm border transition-all cursor-pointer ${
                          vehiculo.cantidadpisos === p
                            ? 'bg-[#0D3B8E] text-white border-[#0D3B8E]'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {p} {p === 1 ? 'Piso' : 'Pisos'}
                      </button>
                    ))}
                  </div>
                </FLD>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            <FLD>
              <label style={LB}>Año</label>
              <input type="number" style={IS} value={vehiculo.anio} onChange={(e) => setVehiculo(v => ({ ...v, anio: Number(e.target.value) }))} placeholder="2024" onFocus={onFocus} onBlur={onBlur} />
            </FLD>
            <FLD>
              <label style={LB}>Color</label>
              <input type="text" style={IS} value={vehiculo.color} onChange={(e) => setVehiculo(v => ({ ...v, color: e.target.value }))} placeholder="Blanco" onFocus={onFocus} onBlur={onBlur} />
            </FLD>
            <FLD>
              <label style={LB}>Chasis</label>
              <input type="text" style={IS} value={vehiculo.chasis} onChange={(e) => setVehiculo(v => ({ ...v, chasis: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
            </FLD>
            <FLD>
              <label style={LB}>Motor</label>
              <input type="text" style={IS} value={vehiculo.motor} onChange={(e) => setVehiculo(v => ({ ...v, motor: e.target.value }))} onFocus={onFocus} onBlur={onBlur} />
            </FLD>
          </div>
        </div>

        {/* Tarjeta lateral: Vista Previa en Vivo */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Vista Previa en Vivo
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-[#0D3B8E]">
              {tipoVehiculo === 'FURGON' ? 'Furgón' : 'Pasajeros'}
            </span>
          </div>

          <div className="rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100 border border-slate-200/70 p-4 flex items-center justify-center">
            <img
              src={busCootranarSide}
              alt="Vista previa Cootranar"
              className="w-full max-w-[260px] h-auto object-contain drop-shadow-md"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
              <span className="block text-[10px] font-bold uppercase text-slate-400">Placa</span>
              <span className="block text-sm font-black text-slate-900 font-mono mt-0.5">
                {vehiculo.placa ? vehiculo.placa.toUpperCase() : '---'}
              </span>
            </div>
            <div className="rounded-xl bg-blue-50/70 border border-blue-200/80 p-3 text-center">
              <span className="block text-[10px] font-bold uppercase text-blue-600/80">Móvil</span>
              <span className="block text-sm font-black text-[#0D3B8E] mt-0.5">
                {vehiculo.numeromovil ? `#${vehiculo.numeromovil}` : '---'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            {tipoBusNombre && (
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700">
                {tipoBusNombre}
              </span>
            )}
            {tipoServNombre && (
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-50 text-emerald-700">
                {tipoServNombre}
              </span>
            )}
            {tipoVehiculo === 'BUS' && vehiculo.capacidad && (
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800">
                {vehiculo.capacidad} sillas
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderPaso3 = () => (
    <DisenadorAsientos
      capacidad={parseInt(vehiculo.capacidad) || 0}
      onChange={(dist) => {
        setDistribucion(dist);
        if (dist?.distribucion) {
          const realCap = dist.distribucion.filter((a: any) => !a.vacio && !a.esPasillo && !a.esBano).length;
          if (realCap !== parseInt(vehiculo.capacidad)) {
            setVehiculo(v => ({ ...v, capacidad: String(realCap) }));
          }
        }
      }}
      valorInicial={distribucion?.distribucion}
    />
  );

  const renderPaso4 = () => {
    const metaDocs: Record<string, { titulo: string; icono: string }> = {
      SOAT: { titulo: 'SOAT', icono: 'verified_user' },
      TECNICOMECANICA: { titulo: 'Tecnomecánica', icono: 'build_circle' },
      LICENCIA_TRANSITO: { titulo: 'Licencia de Tránsito', icono: 'badge' },
    };

    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {['SOAT', 'TECNICOMECANICA', 'LICENCIA_TRANSITO'].map((tipo) => {
          const doc = documentos[tipo];
          const adjunto = Boolean(doc.archivo || idsDocumentos[tipo]);
          const meta = metaDocs[tipo];

          return (
            <div key={tipo} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0D3B8E] flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-xl">{meta.icono}</span>
                    </span>
                    <h4 className="m-0 text-sm font-extrabold text-slate-900 truncate">{meta.titulo}</h4>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0 ${
                      adjunto ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {adjunto ? 'Adjunto ✓' : 'Pendiente'}
                  </span>
                </div>

                <FLD>
                  <label style={LB}>Número documento</label>
                  <input
                    type="text"
                    style={IS}
                    value={doc.numerodocumento}
                    onChange={(e) => setDocumentos((d: any) => ({ ...d, [tipo]: { ...d[tipo], numerodocumento: e.target.value } }))}
                    placeholder="Ej: 123456789"
                    onFocus={onFocus} onBlur={onBlur}
                  />
                </FLD>

                <FLD>
                  <label style={LB}>Fecha vencimiento <span style={REQ}>*</span></label>
                  <DatePicker
                    value={doc.fechavencimiento}
                    onChange={(val) => setDocumentos((d: any) => ({ ...d, [tipo]: { ...d[tipo], fechavencimiento: val } }))}
                    inputClassName="h-[44px] text-sm rounded-lg"
                  />
                </FLD>
              </div>

              <FLD>
                <label style={LB}>Soporte (PDF / Imagen)</label>
                {doc.archivo && (
                  <div className="mb-2 flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11.5px] font-bold text-emerald-700">
                    <span className="material-symbols-outlined text-base shrink-0">check_circle</span>
                    <span className="truncate">{doc.archivo.name}</span>
                  </div>
                )}
                <label className="flex flex-col items-center justify-center gap-1 p-3.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:border-[#0D3B8E] hover:bg-blue-50/40 transition-colors cursor-pointer text-center">
                  <span className="material-symbols-outlined text-xl text-[#0D3B8E]">cloud_upload</span>
                  <span className="text-[11.5px] font-bold text-[#0D3B8E]">
                    {doc.archivo ? 'Reemplazar archivo' : 'Subir archivo'}
                  </span>
                  <span className="text-[10px] text-slate-400">PDF, JPG o PNG</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setDocumentos((d: any) => ({ ...d, [tipo]: { ...d[tipo], archivo: e.target.files?.[0] || d[tipo].archivo } }))}
                    style={{ display: 'none' }}
                  />
                </label>
              </FLD>
            </div>
          );
        })}
      </div>
    );
  };

  const renderPaso5 = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {([
        { tipo: 'CONTRACTUAL', titulo: 'Póliza Contractual (RCC)' },
        { tipo: 'EXTRACONTRACTUAL', titulo: 'Póliza Extracontractual (RCE)' },
      ]).map(({ tipo, titulo }) => {
        const pol = polizas[tipo];
        const adjunto = Boolean(pol.archivo || idsPolizas[tipo]);

        return (
          <div key={tipo} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 text-[#0D3B8E] flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-xl">shield</span>
                  </span>
                  <h4 className="m-0 text-sm font-extrabold text-slate-900">{titulo}</h4>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0 ${
                    adjunto ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {adjunto ? 'Adjunto ✓' : 'Pendiente'}
                </span>
              </div>

              {tipo === 'CONTRACTUAL' && (
                <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-[11.5px] text-amber-900 leading-relaxed">
                  <span className="material-symbols-outlined text-amber-600 text-base shrink-0 mt-0.5">info</span>
                  <span>
                    {tipoVehiculo === 'FURGON'
                      ? 'Decreto 91/1998 art. 10: cubre responsabilidad frente al remitente/destinatario (mín. 250 SMLMV).'
                      : 'Decreto 91/1998 art. 10: cubre muerte, incapacidad y gastos médicos de pasajeros (mín. 60 SMLMV).'}
                  </span>
                </div>
              )}

              <FLD>
                <label style={LB}>Aseguradora <span style={REQ}>*</span></label>
                <select style={IS} value={pol.idaseguradora} onChange={(e) => setPolizas((p: any) => ({ ...p, [tipo]: { ...p[tipo], idaseguradora: e.target.value } }))} onFocus={onFocus} onBlur={onBlur}>
                  <option value="">Seleccionar...</option>
                  {aseguradoras.map(a => <option key={a.idaseguradora} value={a.idaseguradora}>{a.nombre}</option>)}
                </select>
              </FLD>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <FLD>
                  <label style={LB}>Código póliza</label>
                  <input type="text" style={IS} value={pol.codigopoliza} onChange={(e) => setPolizas((p: any) => ({ ...p, [tipo]: { ...p[tipo], codigopoliza: e.target.value } }))} placeholder="Ej: POL-123456" onFocus={onFocus} onBlur={onBlur} />
                </FLD>
                <FLD>
                  <label style={LB}>Fecha vencimiento <span style={REQ}>*</span></label>
                  <DatePicker value={pol.fechavencimiento} onChange={(val) => setPolizas((p: any) => ({ ...p, [tipo]: { ...p[tipo], fechavencimiento: val } }))} inputClassName="h-[44px] text-sm rounded-lg" />
                </FLD>
              </div>
            </div>

            <FLD>
              <label style={LB}>Archivo de Póliza (PDF / Imagen)</label>
              {pol.archivo && (
                <div className="mb-2 flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-[11.5px] font-bold text-emerald-700">
                  <span className="material-symbols-outlined text-base shrink-0">check_circle</span>
                  <span className="truncate">{pol.archivo.name}</span>
                </div>
              )}
              <label className="flex flex-col items-center justify-center gap-1 p-3.5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 hover:border-[#0D3B8E] hover:bg-blue-50/40 transition-colors cursor-pointer text-center">
                <span className="material-symbols-outlined text-xl text-[#0D3B8E]">cloud_upload</span>
                <span className="text-[11.5px] font-bold text-[#0D3B8E]">
                  {pol.archivo ? 'Reemplazar póliza' : 'Subir archivo de póliza'}
                </span>
                <span className="text-[10px] text-slate-400">PDF, JPG o PNG</span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setPolizas((p: any) => ({ ...p, [tipo]: { ...p[tipo], archivo: e.target.files?.[0] || p[tipo].archivo } }))}
                  style={{ display: 'none' }}
                />
              </label>
            </FLD>
          </div>
        );
      })}
    </div>
  );


  const renderPaso6 = () => {
    const minimoConductores = tipoVehiculo === 'FURGON' ? 1 : 2;
    const totalActual = conductores.length + (propEsConductor ? 1 : 0);
    const docsListos = ['SOAT', 'TECNICOMECANICA', 'LICENCIA_TRANSITO'].filter((k) => {
      const d = documentos[k];
      return Boolean(d?.numerodocumento && (d?.archivo || idsDocumentos[k]));
    }).length;
    const polizasListas = ['CONTRACTUAL', 'EXTRACONTRACTUAL'].filter((k) => {
      const p = polizas[k];
      return Boolean(p?.codigopoliza && (p?.archivo || idsPolizas[k]));
    }).length;
    const nombrePropietario = propietario
      ? `${propietario.nombre || ''} ${propietario.apellido || ''}`.trim()
      : (modoProp === 'crear' && (nuevoProp.nombre || nuevoProp.apellido))
        ? `${nuevoProp.nombre} ${nuevoProp.apellido}`.trim()
        : 'Sin definir';
    const tipoBusNombre = tiposBus.find((t: any) => String(t.idtipobus) === String(vehiculo.idtipobus))?.nombre;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.85fr)] gap-5 items-start">
        {/* Columna izquierda: Búsqueda y listado de conductores */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '12px' }}>
            <span className="material-symbols-outlined" style={{ color: '#d97706', fontSize: '20px', flexShrink: 0 }}>info</span>
            <p style={{ margin: 0, fontSize: '13px', color: '#78350f', lineHeight: '1.45' }}>
              Busque conductores por cédula. Si no existe, podrá crearlo aquí.{' '}
              <strong>{tipoVehiculo === 'BUS' ? 'Mínimo 2 conductores principales requeridos.' : 'Mínimo 1 conductor principal requerido.'}</strong>
            </p>
          </div>

          {/* Buscador de conductor */}
          <div style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px', boxShadow: '0 1px 3px rgba(15,23,42,0.04)' }}>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '12px', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 220px' }}>
                <span className="material-symbols-outlined" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontSize: '20px', pointerEvents: 'none' }}>search</span>
                <input
                  type="text"
                  value={docConductor}
                  onChange={(e) => setDocConductor(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), buscarConductor())}
                  style={{ ...IS, padding: '11px 14px 11px 40px', fontSize: '13.5px', borderRadius: '10px' }}
                  placeholder="Cédula del conductor a asignar..."
                  onFocus={onFocus} onBlur={onBlur}
                />
              </div>
              <button
                type="button"
                onClick={buscarConductor}
                disabled={buscandoCond}
                style={{
                  padding: '0 20px', height: '44px', backgroundColor: '#0D3B8E', color: 'white',
                  borderRadius: '10px', fontWeight: 600, fontSize: '13.5px', display: 'flex', alignItems: 'center', gap: '7px',
                  border: 'none', cursor: buscandoCond ? 'not-allowed' : 'pointer', opacity: buscandoCond ? 0.6 : 1, transition: 'background 0.2s', fontFamily: 'inherit',
                  boxShadow: '0 2px 6px rgba(13,59,142,0.22)',
                }}
                onMouseEnter={(e) => { if (!buscandoCond) e.currentTarget.style.backgroundColor = '#0A2E70'; }}
                onMouseLeave={(e) => { if (!buscandoCond) e.currentTarget.style.backgroundColor = '#0D3B8E'; }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '19px' }}>
                  {buscandoCond ? 'hourglass_empty' : 'person_search'}
                </span>
                Buscar
              </button>
            </div>

            <div
              onClick={() => setEsReemplazo(!esReemplazo)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', cursor: 'pointer',
                padding: '10px 12px', borderRadius: '10px',
                backgroundColor: esReemplazo ? '#eff6ff' : '#f8fafc',
                border: esReemplazo ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '18px', color: esReemplazo ? '#1d4ed8' : '#64748b' }}>swap_horiz</span>
                <span style={{ fontSize: '13px', color: esReemplazo ? '#1e3a8a' : '#334155', fontWeight: 600, userSelect: 'none' }}>
                  Marcar como conductor de reemplazo
                </span>
              </div>
              <div style={{
                width: '40px', height: '22px', borderRadius: '999px', padding: '2px',
                backgroundColor: esReemplazo ? '#0D3B8E' : '#cbd5e1',
                display: 'flex', alignItems: 'center', justifyContent: esReemplazo ? 'flex-end' : 'flex-start',
                transition: 'background-color 0.2s', flexShrink: 0,
              }}>
                <div style={{ width: '18px', height: '18px', borderRadius: '50%', backgroundColor: '#ffffff', boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }} />
              </div>
            </div>
          </div>

          {propEsConductor && propietario && (
            <div style={{ padding: '14px 16px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '38px', height: '38px', backgroundColor: '#0D3B8E', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: 700, fontSize: '14px', flexShrink: 0 }}>
                  1
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#1e3a8a' }}>
                    {propietario.nombre} {propietario.apellido}
                    <span style={{ marginLeft: '8px', fontSize: '11px', backgroundColor: '#dbeafe', color: '#1d4ed8', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                      Propietario-Conductor
                    </span>
                  </p>
                  <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#3b82f6' }}>
                    Doc: {propietario.documento} {propYaEsConductor ? '• Ya registrado como conductor' : ''}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Conductores Principales */}
          {conductores.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', paddingLeft: '2px' }}>
                <span className="material-symbols-outlined" style={{ color: '#16a34a', fontSize: '19px' }}>badge</span>
                <h4 style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Conductores Titulares ({conductores.length + (propEsConductor ? 1 : 0)})
                </h4>
              </div>
              {conductores.map((c, i) => (
                <div key={c.idusuario || c.documento} style={{ padding: '12px 14px', backgroundColor: '#ffffff', border: '1px solid #bbf7d0', borderLeft: '4px solid #16a34a', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 1px 2px rgba(15,23,42,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{ width: '36px', height: '36px', backgroundColor: '#16a34a', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: 700, fontSize: '13.5px', flexShrink: 0 }}>
                      {i + 1 + (propEsConductor ? 1 : 0)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span>{c.nombre} {c.apellido}</span>
                        {c.esNuevo && (
                          <span style={{ fontSize: '10.5px', backgroundColor: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                            Nuevo
                          </span>
                        )}
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#475569' }}>
                        Doc: <strong>{c.documento}</strong> · Lic: {c.numerolicencia} · Cat: <strong>{c.categorialicencia}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConductores(prev => prev.filter(x => (x.idusuario || x.documento) !== (c.idusuario || c.documento)))}
                    style={{ background: '#fef2f2', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '8px', display: 'flex', alignItems: 'center', transition: 'background 0.2s', flexShrink: 0 }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fee2e2'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fef2f2'; }}
                    title="Quitar conductor"
                  >
                    <span className="material-symbols-outlined" style={{ color: '#dc2626', fontSize: '18px' }}>close</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Conductores de Reemplazo */}
          {conductoresReemplazo.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', paddingLeft: '2px' }}>
                <span className="material-symbols-outlined" style={{ color: '#2563eb', fontSize: '19px' }}>swap_horiz</span>
                <h4 style={{ margin: 0, fontSize: '12px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Conductores de Reemplazo ({conductoresReemplazo.length})
                </h4>
              </div>
              {conductoresReemplazo.map((c, i) => (
                <div key={c.idusuario || c.documento} style={{ padding: '12px 14px', backgroundColor: '#ffffff', border: '1px solid #bfdbfe', borderLeft: '4px solid #2563eb', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 1px 2px rgba(15,23,42,0.03)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                    <div style={{ width: '36px', height: '36px', backgroundColor: '#2563eb', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontWeight: 700, fontSize: '12.5px', flexShrink: 0 }}>
                      R{i + 1}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                        <span>{c.nombre} {c.apellido}</span>
                        {c.esNuevo && (
                          <span style={{ fontSize: '10.5px', backgroundColor: '#fef3c7', color: '#92400e', padding: '2px 8px', borderRadius: '999px', fontWeight: 600 }}>
                            Nuevo
                          </span>
                        )}
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#475569' }}>
                        Doc: <strong>{c.documento}</strong> · Lic: {c.numerolicencia} · Cat: <strong>{c.categorialicencia}</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConductoresReemplazo(prev => prev.filter(x => (x.idusuario || x.documento) !== (c.idusuario || c.documento)))}
                    style={{ background: '#fef2f2', border: 'none', cursor: 'pointer', padding: '6px', borderRadius: '8px', display: 'flex', alignItems: 'center', transition: 'background 0.2s', flexShrink: 0 }}
                    onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#fee2e2'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#fef2f2'; }}
                    title="Quitar conductor de reemplazo"
                  >
                    <span className="material-symbols-outlined" style={{ color: '#dc2626', fontSize: '18px' }}>close</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {mostrarFormCond && (
            <div style={{ backgroundColor: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '14px', overflow: 'hidden', boxShadow: '0 4px 12px rgba(15,23,42,0.06)' }}>
              <div style={{ backgroundColor: '#f8fafc', padding: '16px 20px', borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{ width: '38px', height: '38px', backgroundColor: '#0D3B8E', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span className="material-symbols-outlined" style={{ color: '#ffffff', fontSize: '20px' }}>badge</span>
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: '#0f172a' }}>
                      Nuevo Conductor · Licencia de Conducción
                    </h4>
                    <p style={{ margin: '2px 0 0 0', fontSize: '12.5px', color: '#64748b' }}>Complete los datos obligatorios para habilitarlo como conductor</p>
                  </div>
                </div>
              </div>

              <div style={{ padding: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                  <FLD>
                    <label style={LB}>Nombre <span style={REQ}>*</span></label>
                    <input
                      type="text"
                      placeholder="Ej: Carlos"
                      value={nuevoCond.nombre}
                      onChange={(e) => setNuevoCond(p => ({ ...p, nombre: e.target.value }))}
                      style={IS}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                  </FLD>
                  <FLD>
                    <label style={LB}>Apellido <span style={REQ}>*</span></label>
                    <input
                      type="text"
                      placeholder="Ej: Rodríguez"
                      value={nuevoCond.apellido}
                      onChange={(e) => setNuevoCond(p => ({ ...p, apellido: e.target.value }))}
                      style={IS}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                  </FLD>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <FLD>
                    <label style={LB}>Teléfono <span style={REQ}>*</span></label>
                    <input
                      type="text"
                      placeholder="Ej: 3001234567"
                      value={nuevoCond.telefono}
                      onChange={(e) => setNuevoCond(p => ({ ...p, telefono: e.target.value }))}
                      style={IS}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                  </FLD>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '14px', marginBottom: '16px' }}>
                  <FLD>
                    <label style={LB}>Nº Licencia <span style={REQ}>*</span></label>
                    <input
                      type="text"
                      placeholder="Ej: 123456789"
                      value={nuevoCond.numerolicencia}
                      onChange={(e) => setNuevoCond(p => ({ ...p, numerolicencia: e.target.value }))}
                      style={IS}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    />
                  </FLD>
                  <FLD>
                    <label style={LB}>Categoría <span style={REQ}>*</span></label>
                    <select
                      value={nuevoCond.categorialicencia}
                      onChange={(e) => setNuevoCond(p => ({ ...p, categorialicencia: e.target.value }))}
                      style={{ ...IS, cursor: 'pointer' }}
                      onFocus={onFocus}
                      onBlur={onBlur}
                    >
                      <option value="">Seleccionar...</option>
                      {['A1','A2','B1','B2','B3','C1','C2','C3'].map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </FLD>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  <FLD>
                    <label style={LB}>Fecha vencimiento <span style={REQ}>*</span></label>
                    <DatePicker
                      value={nuevoCond.fechavencimientolicencia}
                      onChange={(val) => setNuevoCond(p => ({ ...p, fechavencimientolicencia: val }))}
                      inputClassName="h-[44px] text-sm rounded-lg"
                    />
                  </FLD>
                </div>

                <div>
                  <label style={LB}>Archivo Escaneado <span style={REQ}>*</span></label>
                  {archivoLicenciaNuevo ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '10px', marginBottom: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <span className="material-symbols-outlined" style={{ color: '#16a34a', fontSize: '20px' }}>check_circle</span>
                        <span style={{ fontSize: '12.5px', color: '#166534', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{archivoLicenciaNuevo.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setArchivoLicenciaNuevo(null)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'flex', alignItems: 'center' }}
                      >
                        <span className="material-symbols-outlined" style={{ color: '#dc2626', fontSize: '18px' }}>close</span>
                      </button>
                    </div>
                  ) : null}
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '14px', border: '2px dashed #cbd5e1', borderRadius: '10px', cursor: 'pointer', backgroundColor: '#f8fafc', transition: 'all 0.2s' }} onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#0D3B8E'; e.currentTarget.style.backgroundColor = '#eff6ff'; }} onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#cbd5e1'; e.currentTarget.style.backgroundColor = '#f8fafc'; }}>
                    <span className="material-symbols-outlined" style={{ color: '#64748b', fontSize: '22px' }}>upload_file</span>
                    <span style={{ fontSize: '13px', color: '#475569', fontWeight: 600 }}>Seleccionar Archivo (PDF/IMG)</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => setArchivoLicenciaNuevo(e.target.files?.[0] || null)}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>
              </div>

              <div style={{ padding: '14px 20px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => { setMostrarFormCond(false); setDocConductor(''); setEsReemplazo(false); }}
                  style={{ flex: 1, padding: '10px 14px', border: '1px solid #cbd5e1', backgroundColor: '#ffffff', color: '#475569', fontSize: '13px', fontWeight: 600, borderRadius: '9px', cursor: 'pointer', transition: 'all 0.2s', fontFamily: 'inherit' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f1f5f9'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#ffffff'; }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={agregarConductorNuevo}
                  style={{ flex: 1, padding: '10px 14px', border: 'none', backgroundColor: '#0D3B8E', color: '#ffffff', fontSize: '13px', fontWeight: 600, borderRadius: '9px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px', transition: 'all 0.2s', boxShadow: '0 2px 6px rgba(13,59,142,0.2)', fontFamily: 'inherit' }}
                  onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#0A2E70'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = '#0D3B8E'; }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>check</span>
                  Agregar conductor
                </button>
              </div>
            </div>
          )}

          {totalActual < minimoConductores && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '12px' }}>
              <span className="material-symbols-outlined" style={{ color: '#dc2626', fontSize: '20px' }}>warning</span>
              <p style={{ margin: 0, fontSize: '13px', color: '#991b1b', fontWeight: 600 }}>
                Faltan {minimoConductores - totalActual} conductor(es) principal(es) por asignar
              </p>
            </div>
          )}
        </div>

        {/* Columna derecha: Resumen sticky del vehículo */}
        <div className="lg:sticky lg:top-4" style={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 4px 14px rgba(15,23,42,0.06)' }}>
          <div style={{ background: 'linear-gradient(135deg, #0D3B8E 0%, #1e40af 100%)', padding: '16px 18px', color: '#ffffff' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="material-symbols-outlined" style={{ fontSize: '20px', color: '#93c5fd' }}>
                  {tipoVehiculo === 'FURGON' ? 'local_shipping' : 'directions_bus'}
                </span>
                <span style={{ fontSize: '13.5px', fontWeight: 700, letterSpacing: '-0.01em' }}>Resumen del Vehículo</span>
              </div>
              <span style={{ fontSize: '11px', fontWeight: 700, backgroundColor: 'rgba(255,255,255,0.18)', padding: '3px 9px', borderRadius: '999px' }}>
                {tipoVehiculo === 'FURGON' ? 'Furgón' : 'Bus'}
              </span>
            </div>
            <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span style={{ backgroundColor: '#facc15', color: '#0f172a', fontWeight: 800, fontSize: '13px', padding: '3px 10px', borderRadius: '6px', letterSpacing: '0.06em', border: '1.5px solid #0f172a' }}>
                {vehiculo.placa ? vehiculo.placa.toUpperCase() : 'SIN PLACA'}
              </span>
              <span style={{ fontSize: '12.5px', color: '#dbeafe', fontWeight: 600 }}>
                Móvil #{vehiculo.numeromovil || '---'}
              </span>
            </div>
          </div>

          <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: '11px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', paddingBottom: '9px', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b' }}>Propietario</span>
              <span style={{ color: '#0f172a', fontWeight: 600, textAlign: 'right', maxWidth: '60%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nombrePropietario}</span>
            </div>
            {tipoVehiculo === 'BUS' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', paddingBottom: '9px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Tipo de Bus</span>
                  <span style={{ color: '#0f172a', fontWeight: 600 }}>{tipoBusNombre || 'Sin definir'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', paddingBottom: '9px', borderBottom: '1px solid #f1f5f9' }}>
                  <span style={{ color: '#64748b' }}>Capacidad</span>
                  <span style={{ color: '#0f172a', fontWeight: 700 }}>{vehiculo.capacidad ? `${vehiculo.capacidad} sillas` : '—'}</span>
                </div>
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', paddingBottom: '9px', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b' }}>Documentos</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: docsListos === 3 ? '#15803d' : '#b45309', backgroundColor: docsListos === 3 ? '#dcfce7' : '#fef3c7', padding: '2px 8px', borderRadius: '999px', fontSize: '11.5px' }}>
                {docsListos}/3
                {docsListos === 3 && <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>check_circle</span>}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px', paddingBottom: '9px', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ color: '#64748b' }}>Pólizas</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: polizasListas === 2 ? '#15803d' : '#b45309', backgroundColor: polizasListas === 2 ? '#dcfce7' : '#fef3c7', padding: '2px 8px', borderRadius: '999px', fontSize: '11.5px' }}>
                {polizasListas}/2
                {polizasListas === 2 && <span className="material-symbols-outlined" style={{ fontSize: '13px' }}>check_circle</span>}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
              <span style={{ color: '#64748b' }}>Conductores</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: totalActual >= minimoConductores ? '#15803d' : '#dc2626', backgroundColor: totalActual >= minimoConductores ? '#dcfce7' : '#fee2e2', padding: '2px 8px', borderRadius: '999px', fontSize: '11.5px' }}>
                {totalActual}/{minimoConductores} titular{minimoConductores > 1 ? 'es' : ''}{conductoresReemplazo.length > 0 ? ` + ${conductoresReemplazo.length} R` : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSubmit}
              disabled={guardando}
              style={{
                marginTop: '8px', width: '100%', padding: '12px 16px', border: 'none',
                borderRadius: '11px', background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)', color: 'white',
                fontSize: '13.5px', fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '7px',
                opacity: guardando ? 0.65 : 1, boxShadow: '0 4px 12px rgba(22,163,74,0.28)', transition: 'transform 0.15s, box-shadow 0.15s',
              }}
              onMouseEnter={(e) => { if (!guardando) e.currentTarget.style.transform = 'translateY(-1px)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '19px' }}>check_circle</span>
              {guardando ? 'Guardando...' : modoEdicion ? 'Actualizar Vehículo' : 'Guardar Vehículo'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const pasos = tipoVehiculo === 'FURGON'
    ? [renderPaso1, renderPaso2, renderPaso4, renderPaso5, renderPaso6]
    : [renderPaso1, renderPaso2, renderPaso3, renderPaso4, renderPaso5, renderPaso6];

  if (cargandoDatos) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '100px 32px', backgroundColor: 'white', borderRadius: '12px', border: '1px solid #f1f5f9' }}>
        <span className="material-symbols-outlined" style={{ fontSize: '48px', color: '#0D3B8E', animation: 'spin 2s linear infinite', marginBottom: '20px' }}>progress_activity</span>
        <p style={{ fontSize: '15px', color: '#64748b', fontWeight: 500 }}>Cargando información del vehículo...</p>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  return (
    <>
    <div style={{
      width: '100%', maxWidth: '100%',
      backgroundColor: 'white',
      borderRadius: '12px',
      boxShadow: '0 1px 4px rgba(0,0,0,0.08)',
      border: '1px solid #f1f5f9',
      overflow: 'visible',
    }}>
      {/* Header con título y stepper conectado */}
      <div style={{
        padding: '20px clamp(16px, 3vw, 32px) 18px',
        borderBottom: '1px solid #e2e8f0',
        backgroundColor: '#ffffff',
        borderTopLeftRadius: '16px',
        borderTopRightRadius: '16px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '11px',
              background: 'linear-gradient(135deg, #0D3B8E 0%, #1e40af 100%)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 10px rgba(13,59,142,0.22)',
            }}>
              <span className="material-symbols-outlined" style={{ color: '#ffffff', fontSize: '22px' }}>
                {tipoVehiculo === 'FURGON' ? 'local_shipping' : 'directions_bus'}
              </span>
            </div>
            <div>
              <h3 style={{ fontWeight: 700, color: '#0f172a', fontSize: '17px', margin: 0, letterSpacing: '-0.01em' }}>
                {modoEdicion ? 'Editar Vehículo' : 'Registrar Vehículo'}
              </h3>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                {PASOS[pasoActual]} · {tipoVehiculo === 'FURGON' ? 'Furgón de Encomiendas' : 'Bus de Pasajeros'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>
              Paso {pasoActual + 1} de {PASOS.length}
            </span>
            <div style={{
              fontSize: '13px',
              fontWeight: 700,
              color: '#0D3B8E',
              backgroundColor: '#eff6ff',
              padding: '4px 12px',
              borderRadius: '999px',
              border: '1px solid #bfdbfe',
            }}>
              {Math.round(((pasoActual + 1) / PASOS.length) * 100)}%
            </div>
          </div>
        </div>

        {/* Barra de progreso delgada animada */}
        <div style={{
          width: '100%',
          height: '4px',
          backgroundColor: '#f1f5f9',
          borderRadius: '999px',
          overflow: 'hidden',
          marginBottom: '18px',
          position: 'relative',
        }}>
          <div
            ref={barraProgresoRef}
            style={{
              height: '100%',
              width: `${((pasoActual + 1) / PASOS.length) * 100}%`,
              background: 'linear-gradient(90deg, #0D3B8E 0%, #2563eb 100%)',
              borderRadius: '999px',
              transition: 'width 0.6s ease-out',
            }}
          />
        </div>

        {/* Stepper circular numerado con líneas conectoras */}
        <div
          className="no-scrollbar"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            paddingBottom: '2px',
            width: '100%',
          }}
        >
          {PASOS.map((paso, i) => {
            const completado = i < pasoActual;
            const activo = i === pasoActual;
            return (
              <Fragment key={i}>
                <button
                  type="button"
                  onClick={() => setPasoActual(i)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: activo ? '#eff6ff' : 'transparent',
                    border: activo ? '1px solid #bfdbfe' : '1px solid transparent',
                    borderRadius: '999px',
                    padding: '5px 12px 5px 6px',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'all 0.2s',
                  }}
                >
                  <span style={{
                    width: '26px',
                    height: '26px',
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: 700,
                    transition: 'all 0.2s',
                    backgroundColor: completado ? '#16a34a' : activo ? '#0D3B8E' : '#e2e8f0',
                    color: completado || activo ? '#ffffff' : '#64748b',
                    boxShadow: activo ? '0 2px 8px rgba(13,59,142,0.32)' : 'none',
                  }}>
                    {completado ? (
                      <span className="material-symbols-outlined" style={{ fontSize: '15px', fontWeight: 700 }}>check</span>
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span style={{
                    fontSize: '12.5px',
                    fontWeight: activo ? 700 : 600,
                    color: completado ? '#15803d' : activo ? '#0D3B8E' : '#64748b',
                  }}>
                    {paso}
                  </span>
                </button>
                {i < PASOS.length - 1 && (
                  <div style={{
                    flex: '1 1 18px',
                    minWidth: '16px',
                    height: '2px',
                    margin: '0 4px',
                    borderRadius: '999px',
                    backgroundColor: i < pasoActual ? '#16a34a' : '#e2e8f0',
                    transition: 'background-color 0.3s',
                  }} />
                )}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Contenido del paso actual */}
      <div style={{ padding: 'clamp(16px, 3vw, 28px)', minHeight: '340px', backgroundColor: '#f8fafc' }}>
        <div ref={contenidoPasoRef} style={{ maxWidth: '1080px', margin: '0 auto', width: '100%' }}>
          {pasos[pasoActual]()}
        </div>
      </div>

      {/* Footer con botones de navegación */}
      <div style={{
        padding: '12px clamp(12px, 3vw, 28px)',
        borderTop: '1px solid #f1f5f9',
        backgroundColor: 'white',
        borderBottomLeftRadius: '12px',
        borderBottomRightRadius: '12px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        flexWrap: 'wrap',
        width: '100%',
        boxSizing: 'border-box',
      }}>
        <div style={{ display: 'flex', flex: '1 1 auto', minWidth: 'fit-content' }}>
          {pasoActual > 0 && (
            <button
              type="button"
              onClick={anterior}
              style={{
                padding: '8px 14px', border: '1px solid #e2e8f0',
                borderRadius: '8px', background: 'white', color: '#475569',
                fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
                fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '4px',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
              onMouseLeave={e => (e.currentTarget.style.background = 'white')}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>chevron_left</span>
              Anterior
            </button>
          )}
        </div>
        <div style={{ display: 'flex', gap: '8px', flex: '1 1 auto', justifyContent: 'flex-end', minWidth: 'fit-content' }}>
          <button
            type="button"
            onClick={onCancelar}
            style={{
              padding: '8px 14px', border: '1px solid #e2e8f0',
              borderRadius: '8px', background: 'white', color: '#64748b',
              fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
              fontFamily: 'inherit', transition: 'background 0.15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
            onMouseLeave={e => (e.currentTarget.style.background = 'white')}
          >
            Cancelar
          </button>
          {pasoActual < PASOS.length - 1 ? (
            <button
              ref={botonSiguienteRef}
              type="button"
              onClick={siguiente}
              style={{
                padding: '8px 16px', border: 'none',
                borderRadius: '8px', background: '#0D3B8E', color: 'white',
                fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
                fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '4px',
                boxShadow: '0 1px 3px rgba(13,59,142,0.3)', transition: 'background 0.15s',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = '#0A2E70';
                gsap.to(e.currentTarget, { scale: 1.03, duration: 0.2, ease: 'back.out(1.7)' });
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = '#0D3B8E';
                gsap.to(e.currentTarget, { scale: 1, duration: 0.2 });
              }}
            >
              Siguiente
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>chevron_right</span>
            </button>
          ) : (
            <button
              ref={botonSiguienteRef}
              type="button"
              onClick={handleSubmit}
              disabled={guardando}
              style={{
                padding: '8px 16px', border: 'none',
                borderRadius: '8px', background: '#16a34a', color: 'white',
                fontSize: '12.5px', fontWeight: 600, cursor: guardando ? 'not-allowed' : 'pointer',
                fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: '4px',
                opacity: guardando ? 0.6 : 1, transition: 'background 0.15s',
              }}
              onMouseEnter={e => { 
                if (!guardando) {
                  e.currentTarget.style.background = '#15803d';
                  gsap.to(e.currentTarget, { scale: 1.03, duration: 0.2, ease: 'back.out(1.7)' });
                }
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = '#16a34a';
                if (!guardando) gsap.to(e.currentTarget, { scale: 1, duration: 0.2 });
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>save</span>
              {guardando ? 'Guardando...' : modoEdicion ? 'Actualizar Vehículo' : 'Guardar Vehículo'}
            </button>
          )}
        </div>
      </div>
    </div>

    {/* Success Modal */}
    {exitoModal.show && (
      <div 
        style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}
        ref={(el) => {
          if (el) {
            gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 });
          }
        }}
      >
        <div 
          style={{ backgroundColor: 'white', borderRadius: '24px', padding: '48px 32px', width: '100%', maxWidth: '400px', textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
          ref={(el) => {
            if (el) {
              gsap.fromTo(
                el,
                { scale: 0.7, opacity: 0, y: 50 },
                { scale: 1, opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.7)' }
              );
            }
          }}
        >
          <div 
            style={{ width: '80px', height: '80px', backgroundColor: '#dcfce7', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}
            ref={(el) => {
              if (el) {
                gsap.fromTo(
                  el,
                  { scale: 0, rotation: -180 },
                  { scale: 1, rotation: 0, duration: 0.6, delay: 0.2, ease: 'elastic.out(1, 0.5)' }
                );
              }
            }}
          >
            <span className="material-symbols-outlined" style={{ color: '#16a34a', fontSize: '48px', fontWeight: 'bold' }}>check</span>
          </div>
          <h3 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '12px', letterSpacing: '-0.02em' }}>¡Registro Exitoso!</h3>
          <p style={{ fontSize: '15px', color: '#64748b', lineHeight: '1.6', marginBottom: '32px' }}>{exitoModal.mensaje}</p>
          <button
            onClick={onVehiculoCreado}
            style={{ width: '100%', padding: '16px', backgroundColor: '#0D3B8E', color: 'white', borderRadius: '16px', fontSize: '15px', fontWeight: 700, border: 'none', cursor: 'pointer', boxShadow: '0 10px 15px -3px rgba(13,59,142,0.3)', transition: 'transform 0.2s, background 0.2s' }}
            onMouseEnter={e => {
              e.currentTarget.style.backgroundColor = '#0A265E';
              gsap.to(e.currentTarget, { scale: 1.03, duration: 0.2 });
            }}
            onMouseLeave={e => {
              e.currentTarget.style.backgroundColor = '#0D3B8E';
              gsap.to(e.currentTarget, { scale: 1, duration: 0.2 });
            }}
          >
            Entendido
          </button>
        </div>
      </div>
    )}

    {/* Error Modal - errores de conductores ocurridos al guardar en modo edición */}
    {erroresGuardado.length > 0 && (
      <div
        style={{ position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh', backgroundColor: 'rgba(15, 23, 42, 0.45)', backdropFilter: 'blur(12px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }}
        ref={(el) => {
          if (el) {
            gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3 });
          }
        }}
      >
        <div
          style={{ backgroundColor: 'white', borderRadius: '24px', padding: '40px 32px', width: '100%', maxWidth: '480px', textAlign: 'left', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <div style={{ width: '48px', height: '48px', backgroundColor: '#fee2e2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <span className="material-symbols-outlined" style={{ color: '#dc2626', fontSize: '28px' }}>error</span>
            </div>
            <h3 style={{ fontSize: '19px', fontWeight: 800, color: '#0f172a', letterSpacing: '-0.02em' }}>El vehículo se actualizó con errores</h3>
          </div>
          <p style={{ fontSize: '14px', color: '#64748b', lineHeight: '1.6', marginBottom: '16px' }}>
            Los datos básicos, documentos y pólizas se guardaron, pero ocurrieron los siguientes errores al gestionar los conductores. Revise y corrija antes de intentar un despacho:
          </p>
          <ul style={{ margin: '0 0 24px 0', padding: '0 0 0 20px', fontSize: '13px', color: '#991b1b', lineHeight: '1.6' }}>
            {erroresGuardado.map((msg, i) => (
              <li key={i} style={{ marginBottom: '6px' }}>{msg}</li>
            ))}
          </ul>
          <button
            onClick={() => {
              setErroresGuardado([]);
              onVehiculoCreado();
            }}
            style={{ width: '100%', padding: '14px', backgroundColor: '#0D3B8E', color: 'white', borderRadius: '14px', fontSize: '14px', fontWeight: 700, border: 'none', cursor: 'pointer' }}
          >
            Entendido
          </button>
        </div>
      </div>
    )}
    </>
  );
}
