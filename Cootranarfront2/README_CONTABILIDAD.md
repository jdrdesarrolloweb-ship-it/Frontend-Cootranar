# Guía de Funcionalidades — Módulo de Contabilidad Cootranar

Este documento resume qué hace cada sección del módulo de **Contabilidad** y **Extractos de Buses**, y qué controles financieros, tributarios, laborales y operativos permite llevar en la cooperativa.

---

## 1. Contabilidad (Operación Diaria)

### Dashboard y buscador
* **Qué hace:** Centraliza el resumen financiero anual (ingresos, costos, gastos, utilidad y saldos de caja, bancos, cartera, proveedores, inventario e impuestos), resultados mes a mes, indicadores financieros (liquidez, endeudamiento, margen bruto y neto) y el estado de conciliación entre módulos.
* **Qué permite llevar:** Monitoreo diario de la salud financiera, alertas en vivo de errores de contabilización o facturas pendientes ante la DIAN, y acceso directo a cualquier función mediante el **buscador rápido de tareas**.

### Comprobantes
* **Qué hace:** Permite crear, editar en borrador, contabilizar, imprimir y reversar (mediante comprobante espejo) asientos contables manuales, además de consultar todos los comprobantes automáticos generados por el sistema y gestionar plantillas de **Documentos Automáticos** recurrentes.
* **Qué permite llevar:** Registro de partida doble validado (débitos = créditos), exigencia de tercero y centro de costo según la cuenta PUC, trazabilidad completa y soporte impreso con firmas.

### Facturación electrónica
* **Qué hace:** Consolida en una sola vista todos los documentos electrónicos emitidos por **Tiquetes**, **Encomiendas**, **Almacén** (facturas y notas crédito) y **Nómina electrónica**.
* **Qué permite llevar:** Control de estado ante la DIAN (Aprobada, Pendiente, Error, Anulada), consulta de **CUFE/CUNE**, descarga del PDF, verificación directa en el portal de la DIAN, exportación a Excel y **reenvío manual o en lote** de documentos pendientes.

### Integraciones
* **Qué hace:** Muestra la cola de eventos automáticos provenientes de Taquilla/Transporte, Almacén, Caja y Cuentas por Pagar, y compara los saldos de los módulos operativos contra los saldos contables.
* **Qué permite llevar:** Auditoría de contabilización automática en tiempo real, reprocesamiento de eventos pendientes o con error, y control de cuadre entre operación y contabilidad.

---

## 2. Tesorería y Cartera

### Bancos y CxP
* **Qué hace:** Administra las cuentas bancarias (con creación automática de su auxiliar en `1110`/`1120`), transferencias entre cuentas del disponible, importación y **conciliación de extractos bancarios** (automática y manual), **Cuentas por Pagar (CxP)** a proveedores y consulta rápida de cartera.
* **Qué permite llevar:** Saldos bancarios en libros vs. extracto, partidas pendientes por conciliar, control de vencimientos de proveedores, pagos/egresos y anulaciones.

### Caja menor, NIIF y sedes
* **Qué hace:** Agrupa cinco herramientas clave:
  1. **Caja menor:** Constitución de fondos en `110510`, registro de gastos por soporte, reembolsos contra banco y cierre/legalización del fondo.
  2. **Cartera por edades (30/60/90/180 días):** Clasificación de cuentas por cobrar vencidas y exportación a Excel.
  3. **Deterioro NIIF:** Cálculo previsualizado y contabilización del deterioro de cartera (general por porcentajes de edad e individual).
  4. **Planes de pago:** Simulación, creación y causación mensual de intereses/financiación implícita para acuerdos de pago.
  5. **Sucursales (agencias):** Asignación de cada caja a su agencia y resultados contables separados por sede.
* **Qué permite llevar:** Control interno del efectivo menor, cumplimiento de normas NIIF en cartera y rentabilidad por sucursal.

---

## 3. Libros e Impuestos

### Libros contables
* **Qué hace:** Genera **Balance de Prueba** (por nivel 1 a 5 y centro de costo), **Libro Diario**, **Libro Mayor por cuenta** y **Auxiliar por tercero**, todos filtrables por rango de fechas y por **sucursal (agencia)**.
* **Qué permite llevar:** Revisión de sumas iguales, trazabilidad cuenta por cuenta y tercero por tercero, impresión y exportación a Excel.

### Estados financieros
* **Qué hace:** Emite el **Estado de Situación Financiera** (validando `Activo = Pasivo + Patrimonio`), **Estado de Resultados**, **Flujo de Efectivo**, **Cambios en el Patrimonio** y **Comparativo** entre períodos, con filtro por sucursal.
* **Qué permite llevar:** Reportes gerenciales y oficiales listos para imprimir/PDF con encabezados de la cooperativa y firmas de representante legal y contador, además de exportación a Excel.

### Impuestos y UVT
* **Qué hace:** Integra los módulos tributarios: **IVA** (generado, descontable y saldo), **Retenciones practicadas y certificados anuales en PDF**, **Información Exógena** (con mapeo de conceptos), **ICA**, **Impuesto de Renta Régimen Tributario Especial (cooperativas)**, **Reasignación de bases** y **UVT y tarifas**.
* **Qué permite llevar:** Apoyo completo para declaraciones nacionales y municipales, expedición de certificados de retención a terceros y control de topes en UVT.

---

## 4. Nómina y Gestión

### Nómina, PILA y DIAN
* **Qué hace:** Gestiona el ciclo completo de personal y nómina en 6 pestañas:
  1. **Nóminas:** Creación en borrador, novedades (horas extras, incapacidades, licencias, comisiones), retención en la fuente automática, causación contable, desprendibles de pago, planilla de seguridad social, **archivo plano PILA**, **archivo PAB Bancolombia** y transmisión de **Nómina Electrónica DIAN (Factus)** (incluyendo notas de ajuste de eliminación).
  2. **Empleados:** Datos laborales DIAN y códigos de EPS, fondo de pensiones, caja de compensación y riesgo ARL.
  3. **Préstamos y libranzas:** Control de créditos a empleados y descuento automático de cuotas en nómina.
  4. **Asistencia:** Marcaciones manuales, importación de archivos y gestión de dispositivos biométricos/QR.
  5. **Prestaciones:** Liquidación y contabilización de prima, cesantías, intereses y vacaciones.
  6. **Liquidación de contrato:** Cálculo y contabilización de retiro definitivo de empleados.
* **Qué permite llevar:** Cumplimiento laboral, contable, bancario y tributario (DIAN/PILA) de toda la planta de personal.

### Activos fijos y diferidos
* **Qué hace:** Registra activos fijos (flota, equipos, inmuebles) con vida útil y valor residual, ejecuta la **depreciación mensual automática** en línea recta y gestiona bajas de activos; además administra **Activos Diferidos** (gastos pagados por anticipado) con amortización mensual y reverso.
* **Qué permite llevar:** Control del costo histórico, depreciación acumulada, valor en libros y amortización periódica de gastos diferidos.

### Presupuestos
* **Qué hace:** Permite cargar el presupuesto mensual por cuenta (ingresos, costos y gastos) y por centro de costo, comparándolo en tiempo real contra lo ejecutado en contabilidad.
* **Qué permite llevar:** Seguimiento de variaciones, porcentaje de cumplimiento y exportación a Excel.

### Mantenimiento y rodamiento
* **Qué hace:** Define rutinas preventivas de mantenimiento, registra mantenimientos de vehículos, muestra alertas de vencimiento de documentos (SOAT, tecnomecánica, pólizas) y genera/administra el **Plan de Rodamiento** por turnos.
* **Qué permite llevar:** Control operativo y de costos de la flota vinculado al área contable.

---

## 5. Catálogos y Cierre

### Plan de cuentas (PUC)
* **Qué hace:** Administra el Plan Único de Cuentas, las **Cuentas por operación** (qué cuenta contable usa cada evento automático), los **Centros de costo** y los **Niveles del PUC**.
* **Qué permite llevar:** Estructura contable parametrizable y ordenada sin tocar código.

### Terceros
* **Qué hace:** Gestiona clientes, proveedores, socios y empleados con tipo de documento, NIT/cédula, dígito de verificación (DV), responsabilidades fiscales, sincronización automática con usuarios del sistema e historial contable por tercero.
* **Qué permite llevar:** Base unificada de terceros para facturación, retenciones, exógena y auxiliares.

### Configuración y cierre
* **Qué hace:** Centraliza 8 pestañas administrativas:
  1. **Períodos y cierre:** Apertura/cierre de meses, **Cierre anual del ejercicio** (31 de diciembre) y **Aplicación del excedente cooperativo (Ley 79 de 1988)** con reservas y fondos de educación/solidaridad.
  2. **Empresa:** Razón social, NIT y datos legales para informes.
  3. **Parámetros:** SMMLV, auxilio de transporte, cuenta Bancolombia PAB, código ARL, porcentajes de deterioro y tasa de mercado.
  4. **Tipos de comprobante:** Prefijos y consecutivos.
  5. **Resoluciones DIAN:** Control de vigencia, consumo y sincronización de rangos desde Factus.
  6. **Unificar entidades:** Fusión segura de terceros o cuentas duplicadas (con opción de deshacer).
  7. **Contadores:** Gestión de usuarios con rol contable.
  8. **Auditoría:** Registro de quién creó, modificó, cerró o anuló operaciones contables.
* **Qué permite llevar:** Gobierno contable, cierre fiscal/cooperativo y trazabilidad para revisoría fiscal.

---

## 6. Extractos de Buses (Liquidación a Socios Propietarios)

* **Extractos por bus:** Liquidación mensual de cada vehículo de socio (ingresos por pasajes, descuentos de seguro/administración/fondos, cargos, neto a pagar y registro de pago).
* **Cargos al socio:** Registro individual o por lote de combustible, conduces, taller, anticipos, almacén y traslado de nómina del conductor al bus.
* **Expresos:** Control de servicios especiales contratados (VH10).
* **Traslados de recaudo:** Reasignación del producido cuando un bus se vara y otro realiza el viaje.
* **Producido por agencia:** Consolidado de pasajes vendidos por agencia con seguro y cuota de administración.
* **Extractos de socios:** Saldos consolidados a favor y a cargo por asociado con impresión masiva.
* **Vehículos propios y de socios:** Clasificación de la flota (propia vs. vinculada) y control de lo pendiente por liquidar.
* **Descuentos y cargos:** Parametrización de porcentajes de seguro, administración, fondos y conceptos de cargo.

---

## 7. Pantallas agregadas el 15-dic-2026 (endpoints que ya existían)

* **Mi perfil › Mi nómina:** cada empleado ve e imprime sus desprendibles de las nóminas causadas y genera su certificado de ingresos y retenciones (`/mi/nomina/*`). Requiere que su usuario esté vinculado a la hoja de vida en Gestión Humana.
* **Caja › Arqueo y cierre:** opción *Contar por billetes y monedas*; el total se calcula solo y el conteo queda guardado en el historial del turno (`/caja/denominaciones`).
* **Nómina › Novedades:** al registrar vacaciones disfrutadas se muestra el saldo de días pendientes del empleado y avisa si se están anticipando (`/nominas/personal/:id/vacaciones`).
* **Configuración › Resoluciones DIAN:** para nómina y notas de ajuste, botón *Traer rangos de nómina desde Factus* que llena el id y el prefijo (`/nominas/electronica/rangos`).
* **Nómina electrónica:** muestra la resolución vigente de nómina (prefijo, números disponibles, vencimiento y alertas) (`/resoluciones/vigente`).
* **Comprobantes › detalle:** selector de sucursal para corregir la agencia del comprobante (`PUT /comprobantes/:id/agencia`).
* **Liquidación a propietarios › Descuentos:** cuentas sugeridas de un clic para el concepto (`/transporte/cuentas-sugeridas`).
