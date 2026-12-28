import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '../pages/auth/LoginPage';
import { DashboardPage } from '../pages/dashboard/DashboardPage';
import { TiquetesPage } from '../pages/tiquetes/TiquetesPage';
import { TaquillaPage } from '../pages/taquilla/TaquillaPage';
import { EncomiendaPage } from '../pages/encomiendas/EncomiendaPage';
import { DespachosPage } from '../pages/despachos/DespachosPage';
import { GestionTiquetesPage } from '../pages/viajes/GestionTiquetesPage';
import { AgenciasPage } from '../pages/agencias/AgenciasPage';
import { AseguradorasPage } from '../pages/aseguradoras/AseguradorasPage';
import { CiudadesPage } from '../pages/ciudades/CiudadesPage';
import { ConductoresPage } from '../pages/conductores/ConductoresPage';
import { OficinasPage } from '../pages/oficinas/OficinasPage';
import { PolizasPage } from '../pages/polizas/PolizasPage';
import { VehiculosPage } from '../pages/vehiculos/VehiculosPage';
import { ViajesPage } from '../pages/viajes/ViajesPage';
import { BusesSemillaPage } from '../pages/vehiculos/BusesSemillaPage';
import { TiposServicioPage } from '../pages/tipos-servicio/TiposServicioPage';
import { TiposBusPage } from '../pages/tipos-bus/TiposBusPage';
import { RutasPage } from '../pages/rutas/RutasPage';
import { ConfiguracionMillasPage } from '../pages/millas/ConfiguracionMillasPage';
import { GestionContenidoWebPage } from '../pages/contenido-web/GestionContenidoWebPage';
import { TarifasRutaPage } from '../pages/rutas/TarifasRutaPage';
import { ConfiguracionMasivaTarifasPage } from '../pages/rutas/ConfiguracionMasivaTarifasPage';
import { GestionEmpleadosPage } from '../pages/empleados/GestionEmpleadosPage';
import { TaquillerosPage } from '../pages/empleados/TaquillerosPage';
import { EmpleadosEncomiendasPage } from '../pages/empleados/EmpleadosEncomiendasPage';
import { EmpleadosAlmacenPage } from '../pages/empleados/EmpleadosAlmacenPage';
import { CajaPage } from '../pages/contabilidad/CajaPage';
import { ContabilidadDashboardPage } from '../pages/contabilidad/ContabilidadDashboardPage';
import { ComprobantesPage } from '../pages/contabilidad/ComprobantesPage';
import { LibrosPage } from '../pages/contabilidad/LibrosPage';
import { EstadosFinancierosPage } from '../pages/contabilidad/EstadosFinancierosPage';
import { PlanCuentasPage, CentrosCostoPage } from '../pages/contabilidad/PlanCuentasPage';
import { DocumentosSinContabilizarPage } from '../pages/contabilidad/DocumentosSinContabilizarPage';
import { EncomiendasContablesPage } from '../pages/contabilidad/EncomiendasContablesPage';
import { RevisoriaExcepcionesPage, RevisoriaHallazgosPage, RevisoriaIntegridadPage } from '../pages/contabilidad/RevisoriaPages';
import { TercerosPage } from '../pages/contabilidad/TercerosPage';
import { TesoreriaPage, ConciliacionBancariaPage, CarteraPage } from '../pages/contabilidad/TesoreriaPage';
import { ImpuestosPage, ExogenaPage } from '../pages/contabilidad/ImpuestosPage';
import { ActivosPage, PresupuestosPage, NominaPage } from '../pages/contabilidad/GestionContablePages';
import { TesoreriaNiifPage } from '../pages/contabilidad/TesoreriaNiifPage';
import { FlotaPage } from '../pages/contabilidad/FlotaPage';
import { EstacionCombustiblePage } from '../pages/contabilidad/EstacionCombustiblePage';
import { IntegracionesPage } from '../pages/contabilidad/IntegracionesPage';
import { ConfiguracionContablePage } from '../pages/contabilidad/ConfiguracionContablePage';
import { FacturasElectronicasPage } from '../pages/contabilidad/FacturasElectronicasPage';
import {
  LiquidacionPropietariosPage, CargosSocioPage, ExpresosPage, TrasladosRecaudoPage, ProducidoAgenciasPage, ExtractosSociosPage, AportesSocialesPage,
  VehiculosSociosPage, ConceptosExtractoPage,
} from '../pages/contabilidad/LiquidacionPropietariosPage';
import { OficinasEncomiendasPage } from '../pages/oficinas-encomiendas/OficinasEncomiendasPage';
import { TarifasEncomiendasPage } from '../pages/encomiendas/TarifasEncomiendasPage';
import { UsuariosPage } from '../pages/usuarios/UsuariosPage';
import { ReporteIngresosPage } from '../pages/reportes/ReporteIngresosPage';
import { TrazabilidadPagosPage } from '../pages/trazabilidad-pagos/TrazabilidadPagosPage';
import { PerfilPage } from '../pages/perfil/PerfilPage';
import { GestionHumanaDashboardPage } from '../pages/gestion-humana/GestionHumanaDashboardPage';
import { EstructuraPage } from '../pages/gestion-humana/EstructuraPage';
import { EmpleadosGhPage } from '../pages/gestion-humana/EmpleadosGhPage';
import { EmpleadoDetallePage } from '../pages/gestion-humana/EmpleadoDetallePage';
import { ContratosGhPage } from '../pages/gestion-humana/ContratosGhPage';
import { VencimientosPage } from '../pages/gestion-humana/VencimientosPage';
import { PlantillasContratoPage } from '../pages/gestion-humana/PlantillasContratoPage';
import { AprobacionesPage } from '../pages/gestion-humana/AprobacionesPage';
import { AusentismoPage } from '../pages/gestion-humana/AusentismoPage';
import { TurnosPage } from '../pages/gestion-humana/TurnosPage';
import { PesvPage } from '../pages/gestion-humana/PesvPage';
import { PesvFichaPage } from '../pages/gestion-humana/PesvFichaPage';
import { PesvEquiposPage } from '../pages/gestion-humana/PesvEquiposPage';
import { CoberturaPage } from '../pages/gestion-humana/CoberturaPage';
import { VacacionesSaldosPage } from '../pages/gestion-humana/VacacionesSaldosPage';
import { AprobacionHorasPage } from '../pages/gestion-humana/AprobacionHorasPage';
import { AlertasOperacionPage } from '../pages/gestion-humana/AlertasOperacionPage';
import { SstActosPage, SstEmergenciasPage, SstVigilanciaPage } from '../pages/gestion-humana/SstRegistrosPages';
import { CursosPage, IndicadoresMetasPage, MatrizFormacionPage, ReconocimientosPage, ReglamentoPage, RequisicionesPage } from '../pages/gestion-humana/DesarrolloPages';
import { SstPage } from '../pages/gestion-humana/SstPage';
import { ComitesPage } from '../pages/gestion-humana/ComitesPage';
import { BienestarPage } from '../pages/gestion-humana/BienestarPage';
import { SeleccionPage } from '../pages/gestion-humana/SeleccionPage';
import { TramitesPage } from '../pages/gestion-humana/TramitesPage';
import { DisciplinarioPage } from '../pages/gestion-humana/DisciplinarioPage';
import { DesempenoPage } from '../pages/gestion-humana/DesempenoPage';
import { IndicadoresGhPage } from '../pages/gestion-humana/IndicadoresGhPage';
import { ReglasLaboralesPage } from '../pages/gestion-humana/ReglasLaboralesPage';
import { AccesosSensiblesPage } from '../pages/gestion-humana/AccesosSensiblesPage';
import { VerificarCertificadoPage } from '../pages/gestion-humana/VerificarCertificadoPage';
import { PortalEmpleoPage } from '../pages/gestion-humana/PortalEmpleoPage';
import { AlmacenDashboardPage } from '../pages/almacen/AlmacenDashboardPage';
import { PuntoVentaPage } from '../pages/almacen/PuntoVentaPage';
import { VentasAlmacenPage } from '../pages/almacen/VentasAlmacenPage';
import { ProductosAlmacenPage } from '../pages/almacen/ProductosAlmacenPage';
import { InventarioAlmacenPage } from '../pages/almacen/InventarioAlmacenPage';
import { ComprasAlmacenPage } from '../pages/almacen/ComprasAlmacenPage';
import { ConsumoInternoPage } from '../pages/almacen/ConsumoInternoPage';
import { TrasladosAlmacenPage } from '../pages/almacen/TrasladosAlmacenPage';
import { CarteraSociosPage } from '../pages/almacen/CarteraSociosPage';
import { ConfiguracionAlmacenPage } from '../pages/almacen/ConfiguracionAlmacenPage';
import { PrivateRoute } from './PrivateRoute';
import { BaseDatosPage } from '../pages/base-datos/BaseDatosPage';
import { PermisosRolesPage } from '../pages/sistema/PermisosRolesPage';
import { AuditoriaPage } from '../pages/auditoria/AuditoriaPage';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { ROUTES } from '../../shared/constants';

export const AppRouter = () => {
  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Routes>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          {/* Enlace del correo de recuperación de contraseña */}
          <Route path={ROUTES.NUEVA_PASSWORD} element={<LoginPage modo="restablecer" />} />
          {/* Pública: verificación de certificados laborales por código */}
          <Route path={`${ROUTES.VERIFICAR_CERTIFICADO}/:codigo?`} element={<VerificarCertificadoPage />} />
          {/* Pública: portal de empleo */}
          <Route path={ROUTES.PORTAL_EMPLEO} element={<PortalEmpleoPage />} />
          
          {/* Ruta universal de Perfil y Dashboard adaptable por rol */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'TAQUILLERO', 'EMPLEADO_ENCOMIENDAS', 'ALMACENISTA', 'CONTADOR', 'AUXILIAR_CONTABLE', 'TESORERA', 'TESORERIA', 'REVISOR_FISCAL', 'AUXILIAR_ADMINISTRATIVA', 'GESTION_HUMANA', 'DIRECTOR_GH', 'JEFE', 'SST', 'LIDER_PESV', 'COMITE_CONVIVENCIA', 'OPERADOR', 'CONDUCTOR']} />}>
            <Route path={ROUTES.PERFIL} element={<PerfilPage />} />
            <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
          </Route>

          {/* Rutas compartidas (Administrador y Taquillero) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'TAQUILLERO']} />}>
            <Route path={ROUTES.TAQUILLA} element={<TaquillaPage />} />
            <Route path={ROUTES.VIAJES} element={<ViajesPage />} />
            <Route path={ROUTES.BUSES_SEMILLA} element={<BusesSemillaPage />} />
            <Route path={ROUTES.GESTION_TIQUETES} element={<GestionTiquetesPage />} />
          </Route>

          {/* Rutas de Encomiendas (Administrador y Empleado de Encomiendas) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'EMPLEADO_ENCOMIENDAS']} />}>
            <Route path={ROUTES.ENCOMIENDAS} element={<EncomiendaPage />} />
            <Route path={ROUTES.DESPACHOS} element={<DespachosPage />} />
            <Route path={ROUTES.TARIFAS_ENCOMIENDAS} element={<TarifasEncomiendasPage />} />
            <Route path={ROUTES.OFICINAS_ENCOMIENDAS} element={<OficinasEncomiendasPage />} />
          </Route>

          {/* Empleados de Encomiendas: Administrador, Empleado de Encomiendas y Gestión Humana */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'EMPLEADO_ENCOMIENDAS', 'GESTION_HUMANA']} />}>
            <Route path={ROUTES.EMPLEADOS_ENCOMIENDAS} element={<EmpleadosEncomiendasPage />} />
          </Route>

          {/* Almacén de repuestos y lubricantes (Administrador y Almacenista) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'ALMACENISTA']} />}>
            <Route path={ROUTES.ALMACEN} element={<AlmacenDashboardPage />} />
            <Route path={ROUTES.ALMACEN_VENTA} element={<PuntoVentaPage />} />
            <Route path={ROUTES.ALMACEN_VENTAS} element={<VentasAlmacenPage />} />
            <Route path={ROUTES.ALMACEN_PRODUCTOS} element={<ProductosAlmacenPage />} />
            <Route path={ROUTES.ALMACEN_INVENTARIO} element={<InventarioAlmacenPage />} />
            <Route path={ROUTES.ALMACEN_COMPRAS} element={<ComprasAlmacenPage />} />
            <Route path={ROUTES.ALMACEN_CONSUMO} element={<ConsumoInternoPage />} />
            <Route path={ROUTES.ALMACEN_TRASLADOS} element={<TrasladosAlmacenPage />} />
            <Route path={ROUTES.ALMACEN_CARTERA} element={<CarteraSociosPage />} />
          </Route>

          {/* Caja: cajeros de taquilla y almacén, contabilidad, tesorería y administrador */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'TESORERA', 'TESORERIA', 'ALMACENISTA', 'TAQUILLERO']} />}>
            <Route path={ROUTES.CAJA} element={<CajaPage />} />
          </Route>

          {/* Tesorería, Facturación, Extractos y Estación de Combustible */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'TESORERA', 'TESORERIA', 'REVISOR_FISCAL']} />}>
            <Route path={ROUTES.TRAZABILIDAD_PAGOS} element={<TrazabilidadPagosPage />} />
            <Route path={ROUTES.CONT_TESORERIA} element={<TesoreriaPage />} />
            <Route path={ROUTES.CONT_CAJA_MENOR_NIIF} element={<TesoreriaNiifPage />} />
            <Route path={ROUTES.CONT_FACTURAS} element={<FacturasElectronicasPage />} />
            <Route path={ROUTES.CONT_LIQUIDACIONES} element={<LiquidacionPropietariosPage />} />
            <Route path={ROUTES.CONT_EXT_SOCIOS} element={<ExtractosSociosPage />} />
            <Route path={ROUTES.CONT_EDS} element={<EstacionCombustiblePage />} />
          </Route>

          {/* Nómina: Gestión Humana y Contador operan; Tesorería descarga PAB/PILA; Revisor y Auxiliar consultan */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'TESORERA', 'TESORERIA', 'AUXILIAR_CONTABLE', 'REVISOR_FISCAL']} />}>
            <Route path={ROUTES.CONT_NOMINA} element={<NominaPage />} />
          </Route>

          {/* Gestión Humana: Tablero (incluye roles especializados) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'JEFE', 'SST', 'LIDER_PESV']} />}>
            <Route path={ROUTES.GH} element={<GestionHumanaDashboardPage />} />
          </Route>

          {/* Gestión Humana (Administrador, Director GH, Contador solo consulta, Gestión Humana) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH']} />}>
            {/* Gestión Humana: el Contador solo consulta (el backend rechaza sus escrituras) */}
            <Route path={ROUTES.GH_ESTRUCTURA} element={<EstructuraPage />} />
            <Route path={ROUTES.GH_EMPLEADOS} element={<EmpleadosGhPage />} />
            <Route path={`${ROUTES.GH_EMPLEADOS}/:id`} element={<EmpleadoDetallePage />} />
            <Route path={ROUTES.GH_CONTRATOS} element={<ContratosGhPage />} />
            <Route path={ROUTES.GH_VENCIMIENTOS} element={<VencimientosPage />} />
            <Route path={ROUTES.GH_PLANTILLAS} element={<PlantillasContratoPage />} />
            <Route path={ROUTES.GH_AUSENTISMO} element={<AusentismoPage />} />
            <Route path={ROUTES.GH_TURNOS} element={<TurnosPage />} />
            <Route path={ROUTES.GH_VACACIONES} element={<VacacionesSaldosPage />} />
            <Route path={ROUTES.GH_APROBACION_HORAS} element={<AprobacionHorasPage />} />
            <Route path={ROUTES.GH_ALERTAS_OPERACION} element={<AlertasOperacionPage />} />
            <Route path={ROUTES.GH_BIENESTAR} element={<BienestarPage />} />
            <Route path={ROUTES.GH_SELECCION} element={<SeleccionPage />} />
            <Route path={ROUTES.GH_TRAMITES} element={<TramitesPage />} />
            <Route path={ROUTES.GH_DESEMPENO} element={<DesempenoPage />} />
            <Route path={ROUTES.GH_INDICADORES} element={<IndicadoresGhPage />} />
            <Route path={ROUTES.GH_REGLAS} element={<ReglasLaboralesPage />} />
            <Route path={ROUTES.GH_REQUISICIONES} element={<RequisicionesPage />} />
            <Route path={ROUTES.GH_CURSOS} element={<CursosPage />} />
            <Route path={ROUTES.GH_MATRIZ_FORMACION} element={<MatrizFormacionPage />} />
            <Route path={ROUTES.GH_RECONOCIMIENTOS} element={<ReconocimientosPage />} />
            <Route path={ROUTES.GH_INDICADORES_METAS} element={<IndicadoresMetasPage />} />
          </Route>
          {/* SG-SST: incluye rol especializado SST */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'SST']} />}>
            <Route path={ROUTES.GH_SST} element={<SstPage />} />
            <Route path={ROUTES.GH_SST_ACTOS} element={<SstActosPage />} />
            <Route path={ROUTES.GH_SST_EMERGENCIAS} element={<SstEmergenciasPage />} />
            <Route path={ROUTES.GH_SST_VIGILANCIA} element={<SstVigilanciaPage />} />
          </Route>
          {/* Comités: incluye Comité de Convivencia y SST */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'SST', 'COMITE_CONVIVENCIA']} />}>
            <Route path={ROUTES.GH_COMITES} element={<ComitesPage />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR']} />}>
            <Route path={ROUTES.GH_ACCESOS} element={<AccesosSensiblesPage />} />
          </Route>
          {/* PESV: Operador (despacho) solo ve habilitación/verificación; Líder PESV gestiona bloqueos */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'LIDER_PESV', 'OPERADOR']} />}>
            <Route path={ROUTES.GH_PESV} element={<PesvPage />} />
          </Route>
          {/* Ficha y equipos PESV: sin despacho (la ficha muestra datos de salud) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'LIDER_PESV']} />}>
            <Route path={ROUTES.GH_PESV_FICHA} element={<PesvFichaPage />} />
            <Route path={ROUTES.GH_PESV_EQUIPOS} element={<PesvEquiposPage />} />
          </Route>
          {/* Cobertura de ausencias: Gestión Humana y despacho */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'GESTION_HUMANA', 'DIRECTOR_GH', 'OPERADOR']} />}>
            <Route path={ROUTES.GH_COBERTURA} element={<CoberturaPage />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'GESTION_HUMANA', 'DIRECTOR_GH']} />}>
            <Route path={ROUTES.GH_DISCIPLINARIO} element={<DisciplinarioPage />} />
            <Route path={ROUTES.GH_REGLAMENTO} element={<ReglamentoPage />} />
            <Route path={ROUTES.GH_APROBACIONES} element={<AprobacionesPage />} />
            <Route path={ROUTES.GESTION_EMPLEADOS} element={<GestionEmpleadosPage />} />
            <Route path={ROUTES.CONDUCTORES} element={<ConductoresPage />} />
            <Route path={ROUTES.TAQUILLEROS} element={<TaquillerosPage />} />
            <Route path={ROUTES.EMPLEADOS_ALMACEN} element={<EmpleadosAlmacenPage />} />
            <Route path={ROUTES.USUARIOS} element={<UsuariosPage />} />
            <Route
              path={ROUTES.EMPLEADOS_ADMINISTRADORES}
              element={
                <UsuariosPage
                  rolFijo="ADMINISTRADOR"
                  tituloModulo="Gestión de Administradores"
                  subtituloModulo="Personal administrativo con control general y configuración del sistema."
                  botonCrearLabel="Nuevo Administrador"
                  iconoModulo="admin_panel_settings"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_CONTADORES}
              element={
                <UsuariosPage
                  rolFijo="CONTADOR"
                  tituloModulo="Gestión de Contadores"
                  subtituloModulo="Personal contable con acceso a contabilidad, libros, impuestos y facturación."
                  botonCrearLabel="Nuevo Contador"
                  iconoModulo="account_balance"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_AUXILIAR_CONTABLE}
              element={
                <UsuariosPage
                  rolFijo="AUXILIAR_CONTABLE"
                  tituloModulo="Gestión de Auxiliares Contables"
                  subtituloModulo="Equipo de apoyo contable en comprobantes, causaciones, terceros y facturación."
                  botonCrearLabel="Nuevo Auxiliar Contable"
                  iconoModulo="calculate"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_TESORERA}
              element={
                <UsuariosPage
                  rolFijo="TESORERA"
                  tituloModulo="Gestión de Tesoreras"
                  subtituloModulo="Personal encargado de tesorería, caja, bancos, trazabilidad Wompi y pagos."
                  botonCrearLabel="Nueva Tesorera"
                  iconoModulo="account_balance_wallet"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_TESORERIA}
              element={
                <UsuariosPage
                  rolFijo="TESORERIA"
                  tituloModulo="Gestión de Tesorería"
                  subtituloModulo="Área de tesorería, flujo de caja, bancos, pagos Wompi y liquidaciones."
                  botonCrearLabel="Nuevo Tesorería"
                  iconoModulo="savings"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_REVISOR_FISCAL}
              element={
                <UsuariosPage
                  rolFijo="REVISOR_FISCAL"
                  tituloModulo="Gestión de Revisor Fiscal"
                  subtituloModulo="Revisoría fiscal, auditoría de libros contables, estados financieros e impuestos."
                  botonCrearLabel="Nuevo Revisor Fiscal"
                  iconoModulo="fact_check"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_AUXILIAR_ADMINISTRATIVA}
              element={
                <UsuariosPage
                  rolFijo="AUXILIAR_ADMINISTRATIVA"
                  tituloModulo="Gestión de Auxiliar Administrativa"
                  subtituloModulo="Apoyo administrativo, oficinas, agencias, seguros y soporte documental."
                  botonCrearLabel="Nueva Auxiliar Administrativa"
                  iconoModulo="support_agent"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_GESTION_HUMANA}
              element={
                <UsuariosPage
                  rolFijo="GESTION_HUMANA"
                  tituloModulo="Gestión Humana"
                  subtituloModulo="Equipo de talento humano encargado de empleados por rol y nómina."
                  botonCrearLabel="Nuevo Gestión Humana"
                  iconoModulo="diversity_3"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_PROPIETARIOS}
              element={
                <UsuariosPage
                  rolFijo="PROPIETARIO"
                  tituloModulo="Gestión de Propietarios / Socios"
                  subtituloModulo="Socios propietarios de buses vinculados a la cooperativa y sus vehículos."
                  botonCrearLabel="Nuevo Propietario"
                  iconoModulo="key"
                />
              }
            />
            <Route
              path={ROUTES.EMPLEADOS_CLIENTES}
              element={
                <UsuariosPage
                  rolFijo="CLIENTE"
                  tituloModulo="Gestión de Clientes"
                  subtituloModulo="Directorio de clientes y viajeros registrados en la plataforma E-commerce."
                  botonCrearLabel="Nuevo Cliente"
                  iconoModulo="shopping_bag"
                />
              }
            />
          </Route>

          {/* Conciliación, cartera y aportes: tesorería opera; el Auditor consulta */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'TESORERA', 'TESORERIA', 'REVISOR_FISCAL', 'AUDITOR']} />}>
            <Route path={ROUTES.CONT_CONCILIACION} element={<ConciliacionBancariaPage />} />
            <Route path={ROUTES.CONT_CARTERA} element={<CarteraPage />} />
            <Route path={ROUTES.CONT_APORTES} element={<AportesSocialesPage />} />
          </Route>

          {/* Centros, exógena, encomiendas y revisoría fiscal: el Auditor consulta */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'REVISOR_FISCAL', 'AUDITOR']} />}>
            <Route path={ROUTES.CONT_CENTROS} element={<CentrosCostoPage />} />
            <Route path={ROUTES.CONT_EXOGENA} element={<ExogenaPage />} />
            <Route path={ROUTES.CONT_ENCOMIENDAS} element={<EncomiendasContablesPage />} />
            <Route path={ROUTES.CONT_REV_EXCEPCIONES} element={<RevisoriaExcepcionesPage />} />
            <Route path={ROUTES.CONT_REV_HALLAZGOS} element={<RevisoriaHallazgosPage />} />
            <Route path={ROUTES.CONT_REV_INTEGRIDAD} element={<RevisoriaIntegridadPage />} />
          </Route>

          {/* Contabilidad lectura auditoría (incluye Auditor) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'REVISOR_FISCAL', 'AUDITOR']} />}>
            <Route path={ROUTES.CONT} element={<ContabilidadDashboardPage />} />
            <Route path={ROUTES.CONT_COMPROBANTES} element={<ComprobantesPage />} />
            <Route path={ROUTES.CONT_LIBROS} element={<LibrosPage />} />
            <Route path={ROUTES.CONT_ESTADOS} element={<EstadosFinancierosPage />} />
            <Route path={ROUTES.CONT_INTEGRACIONES} element={<IntegracionesPage />} />
            <Route path={ROUTES.CONT_SIN_CONTABILIZAR} element={<DocumentosSinContabilizarPage />} />
          </Route>

          {/* Contabilidad (Administrador, Contador, Auxiliar Contable y Revisor Fiscal) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'CONTADOR', 'AUXILIAR_CONTABLE', 'REVISOR_FISCAL']} />}>
            <Route path={ROUTES.CONT_CUENTAS} element={<PlanCuentasPage />} />
            <Route path={ROUTES.CONT_TERCEROS} element={<TercerosPage />} />
            <Route path={ROUTES.CONT_IMPUESTOS} element={<ImpuestosPage />} />
            <Route path={ROUTES.CONT_ACTIVOS} element={<ActivosPage />} />
            <Route path={ROUTES.CONT_PRESUPUESTOS} element={<PresupuestosPage />} />
            <Route path={ROUTES.CONT_FLOTA} element={<FlotaPage />} />
            <Route path={ROUTES.CONT_CONFIGURACION} element={<ConfiguracionContablePage />} />
            <Route path={ROUTES.CONT_EXT_CARGOS} element={<CargosSocioPage />} />
            <Route path={ROUTES.CONT_EXT_EXPRESOS} element={<ExpresosPage />} />
            <Route path={ROUTES.CONT_EXT_TRASLADOS} element={<TrasladosRecaudoPage />} />
            <Route path={ROUTES.CONT_EXT_AGENCIAS} element={<ProducidoAgenciasPage />} />
            <Route path={ROUTES.CONT_EXT_VEHICULOS} element={<VehiculosSociosPage />} />
            <Route path={ROUTES.CONT_EXT_CONCEPTOS} element={<ConceptosExtractoPage />} />
          </Route>

          {/* Rutas exclusivas del Administrador */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR']} />}>
            <Route path={ROUTES.REPORTE_INGRESOS} element={<ReporteIngresosPage />} />
            <Route path={ROUTES.TIQUETES} element={<TiquetesPage />} />
            <Route path={ROUTES.RUTAS} element={<RutasPage />} />
            <Route path="/rutas/:idruta/tarifas" element={<TarifasRutaPage />} />
            <Route path="/rutas/:idruta/tarifas-masivas" element={<ConfiguracionMasivaTarifasPage />} />
            <Route path={ROUTES.AGENCIAS} element={<AgenciasPage />} />
            <Route path={ROUTES.ASEGURADORAS} element={<AseguradorasPage />} />
            <Route path={ROUTES.CIUDADES} element={<CiudadesPage />} />
            <Route path={ROUTES.OFICINAS} element={<OficinasPage />} />
            <Route path={ROUTES.POLIZAS} element={<PolizasPage />} />
            <Route path={ROUTES.VEHICULOS} element={<VehiculosPage />} />
            <Route path={ROUTES.TIPOS_SERVICIO} element={<TiposServicioPage />} />
            <Route path={ROUTES.TIPOS_BUS} element={<TiposBusPage />} />
            <Route path={ROUTES.CONFIGURACION_MILLAS} element={<ConfiguracionMillasPage />} />
            <Route path={ROUTES.CONTENIDO_WEB} element={<GestionContenidoWebPage />} />
            <Route path={ROUTES.ALMACEN_CONFIGURACION} element={<ConfiguracionAlmacenPage />} />
            <Route path={ROUTES.BASE_DATOS} element={<BaseDatosPage />} />
            <Route path={ROUTES.PERMISOS_ROLES} element={<PermisosRolesPage />} />
          </Route>

          {/* Auditoría: consulta para administrador, auditor y revisor fiscal (la configuración la valida el servidor) */}
          <Route element={<PrivateRoute allowedRoles={['ADMINISTRADOR', 'AUDITOR', 'REVISOR_FISCAL']} />}>
            <Route path={ROUTES.AUDITORIA} element={<AuditoriaPage />} />
          </Route>

          <Route path="/" element={<Navigate to={ROUTES.LOGIN} replace />} />
          <Route path="*" element={<Navigate to={ROUTES.LOGIN} replace />} />
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
};
