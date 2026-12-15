import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layout } from '../../components/layout/Layout';
import { MiGestionHumana } from '../gestion-humana/MiGestionHumana';
import { MisAccesos } from './MisAccesos';
import { MiNomina } from '../contabilidad/MiNomina';
import { useAuth } from '../../hooks/useAuth';
import { useSidebar } from '../../context/SidebarContext';
import { perfilApi } from '../../../infrastructure/services/perfilApi';
import type { PerfilUsuario } from '../../../infrastructure/services/perfilApi';

export const PerfilPage: React.FC = () => {
  const { user, setUser } = useAuth();
  const { theme, isMobile } = useSidebar();
  const isDark = theme === 'dark';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'perfil' | 'seguridad' | 'permisos' | 'notificaciones' | 'vacaciones' | 'nomina'>(() => {
    const t = searchParams.get('tab');
    if (t === 'seguridad' || t === 'permisos' || t === 'notificaciones' || t === 'nomina') return t;
    if (t === 'vacaciones' || t === 'desempeno' || t === 'evaluaciones' || t === 'procesos') return 'vacaciones';
    return 'perfil';
  });
  // Las notificaciones de Gestión Humana (ausencias, desempeño, procesos) abren la pestaña de autoservicio.
  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'vacaciones' || t === 'desempeno' || t === 'evaluaciones' || t === 'procesos') setActiveTab('vacaciones');
  }, [searchParams]);
  const [perfilDetallado, setPerfilDetallado] = useState<PerfilUsuario | null>(null);
  const [saving, setSaving] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Estados del Formulario de Perfil
  const [nombre, setNombre] = useState(user?.nombre || '');
  const [apellido, setApellido] = useState(user?.apellido || '');
  const [correo, setCorreo] = useState(user?.correo || '');
  const [telefono, setTelefono] = useState('');
  const [tipoDocumento, setTipoDocumento] = useState('CC');
  const [documento, setDocumento] = useState('');
  const [cargo, setCargo] = useState(user?.nombrerol || 'Administrador');
  const [bio, setBio] = useState('Colaborador oficial del equipo de transporte y logística de COOTRANAR R.L.');
  const [fotoUrl, setFotoUrl] = useState<string | null>(user?.fotoperfil || null);
  const [modalVisualizarFoto, setModalVisualizarFoto] = useState(false);
  const [zoomFoto, setZoomFoto] = useState(false);

  useEffect(() => {
    if (!modalVisualizarFoto) {
      setZoomFoto(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalVisualizarFoto(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalVisualizarFoto]);

  // Estados del Formulario de Cambio de Contraseña
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setNombre(user.nombre || '');
      setApellido(user.apellido || '');
      setCorreo(user.correo || '');
      setCargo(user.nombrerol || 'Administrador');
      if (user.fotoperfil) {
        setFotoUrl(user.fotoperfil);
      }
    }
    cargarPerfil();
  }, [user]);

  const cargarPerfil = async () => {
    try {
      const data = await perfilApi.obtenerPerfil();
      if (data) {
        setPerfilDetallado(data);
        if (data.nombre) setNombre(data.nombre);
        if (data.apellido) setApellido(data.apellido);
        if (data.correo) setCorreo(data.correo);
        if (data.telefono) setTelefono(data.telefono);
        if (data.documento) setDocumento(data.documento);
        if (data.tipodocumento) setTipoDocumento(data.tipodocumento);
        if (data.nombrerol) setCargo(data.nombrerol);
        if (data.fotoperfil) {
          setFotoUrl(data.fotoperfil);
          if (user && user.fotoperfil !== data.fotoperfil) {
            setUser({ ...user, fotoperfil: data.fotoperfil });
          }
        }
      }
    } catch (err) {
      console.warn('Cargando perfil desde sesión local:', err);
    }
  };

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setFotoUrl(base64);
        // Actualizar sesión de inmediato
        if (user) {
          setUser({
            ...user,
            fotoperfil: base64,
          });
        }
        setMensajeExito('Foto actualizada. Haz clic en "Guardar cambios" para confirmar.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEliminarFoto = async () => {
    setFotoUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (user) {
      setUser({
        ...user,
        fotoperfil: null,
      });
      localStorage.removeItem(`cootranar_foto_perfil_${user.idusuario}`);
      try {
        await perfilApi.actualizarFotoDirecta(null);
      } catch (err) {
        console.warn('Error al eliminar foto de BD:', err);
      }
    }
    setMensajeExito('Foto de perfil eliminada y restablecida.');
  };

  /** Comprime una imagen a máx. 640x640 JPEG (~50-90 KB) para respaldo directo en BD sin perder nitidez. */
  const comprimirImagenBase64 = (dataUrl: string): Promise<string> =>
    new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const MAX = 640;
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          const ratio = Math.min(MAX / width, MAX / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });

  const handleGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMensajeError(null);
    setMensajeExito(null);

    try {
      let nuevaFotoUrl = fotoUrl;

      // 1. Subir la foto al servidor (multipart primero; si falla, respaldo comprimido directo a BD)
      const archivoFisico = fileInputRef.current?.files?.[0];
      if (archivoFisico) {
        const formData = new FormData();
        formData.append('foto', archivoFisico);
        try {
          const res = await perfilApi.actualizarFotoPerfil(formData);
          if (res?.urlFoto || res?.fotoperfil) {
            nuevaFotoUrl = res.urlFoto || res.fotoperfil;
          }
        } catch (backendErr) {
          console.warn('Error al subir multipart, intentando guardado directo comprimido en BD:', backendErr);
          if (fotoUrl) {
            const comprimida = fotoUrl.startsWith('data:image')
              ? await comprimirImagenBase64(fotoUrl)
              : fotoUrl;
            const resDirecta = await perfilApi.actualizarFotoDirecta(comprimida);
            nuevaFotoUrl = resDirecta?.urlFoto || resDirecta?.fotoperfil || comprimida;
          }
        }
      } else if (fotoUrl) {
        const valorEnviar = fotoUrl.startsWith('data:image')
          ? await comprimirImagenBase64(fotoUrl)
          : fotoUrl;
        const resDirecta = await perfilApi.actualizarFotoDirecta(valorEnviar);
        nuevaFotoUrl = resDirecta?.urlFoto || resDirecta?.fotoperfil || valorEnviar;
      }

      // 2. Actualizar estado del usuario en sesión con la URL confirmada por el servidor
      setFotoUrl(nuevaFotoUrl);
      if (user) {
        const usuarioActualizado = {
          ...user,
          nombre: nombre.trim() || user.nombre,
          apellido: apellido.trim() || user.apellido,
          fotoperfil: nuevaFotoUrl,
        };
        setUser(usuarioActualizado);
      }

      setMensajeExito('¡Perfil y foto guardados en la base de datos! Ya se sincronizarán en todos tus dispositivos.');
    } catch (err: any) {
      const detalle = err?.response?.data?.message || err?.message || '';
      setMensajeError(
        `No se pudo guardar la foto en el servidor${detalle ? ` (${detalle})` : ''}. Intenta nuevamente.`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCambiarPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMensajeError(null);
    setMensajeExito(null);

    if (!currentPassword) {
      setMensajeError('Por favor ingresa tu contraseña actual.');
      return;
    }

    if (newPassword.length < 6) {
      setMensajeError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setMensajeError('Las nuevas contraseñas no coinciden.');
      return;
    }

    setSavingPassword(true);
    try {
      await perfilApi.cambiarPassword(currentPassword, newPassword);
      setMensajeExito('Contraseña actualizada correctamente.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Error al actualizar la contraseña. Verifica tu contraseña actual.';
      setMensajeError(msg);
    } finally {
      setSavingPassword(false);
    }
  };

  const rolActual = perfilDetallado?.nombrerol || user?.nombrerol || 'ADMINISTRADOR';

  // Matriz de permisos
  const permisos = [
    {
      modulo: 'Venta de Tiquetes & Taquilla',
      desc: 'Emisión, reserva y cobro de tiquetes para pasajeros',
      activo: rolActual === 'ADMINISTRADOR' || rolActual === 'TAQUILLERO',
      icon: 'confirmation_number',
    },
    {
      modulo: 'Gestión de Viajes & Despachos',
      desc: 'Control de salidas de buses, horarios y frecuencias',
      activo: rolActual === 'ADMINISTRADOR' || rolActual === 'TAQUILLERO',
      icon: 'departure_board',
    },
    {
      modulo: 'Encomiendas y Cargas',
      desc: 'Recepción, rastreo y entrega de paquetes y guías',
      activo: rolActual === 'ADMINISTRADOR' || rolActual === 'EMPLEADO_ENCOMIENDAS',
      icon: 'inventory_2',
    },
    {
      modulo: 'Almacén de Repuestos & Lubricantes',
      desc: 'Inventario por bodega, ventas a socios y público, consumo de flota y cartera',
      activo: rolActual === 'ADMINISTRADOR' || rolActual === 'ALMACENISTA',
      icon: 'warehouse',
    },
    {
      modulo: 'Contabilidad, Tesorería & Impuestos',
      desc: 'Comprobantes, libros, estados financieros, bancos, impuestos y nómina',
      activo: rolActual === 'ADMINISTRADOR' || rolActual === 'CONTADOR',
      icon: 'account_balance',
    },
    {
      modulo: 'Caja',
      desc: 'Apertura, arqueo y cierre de turnos de caja',
      activo: ['ADMINISTRADOR', 'CONTADOR', 'ALMACENISTA', 'TAQUILLERO'].includes(rolActual),
      icon: 'point_of_sale',
    },
    {
      modulo: 'Parque Automotor & Vehículos',
      desc: 'Registro de buses, SOAT, tecnomecánica y distribución de asientos',
      activo: rolActual === 'ADMINISTRADOR',
      icon: 'directions_bus',
    },
    {
      modulo: 'Rutas & Matriz de Tarifas',
      desc: 'Configuración de rutas intermunicipales y precios',
      activo: rolActual === 'ADMINISTRADOR',
      icon: 'alt_route',
    },
    {
      modulo: 'Gestión de Empleados & Usuarios',
      desc: 'Administración de cuentas, taquilleros y conductores',
      activo: rolActual === 'ADMINISTRADOR',
      icon: 'manage_accounts',
    },
    {
      modulo: 'Reportes de Ingresos & Métricas',
      desc: 'Consolidado financiero e informes de recaudación',
      activo: rolActual === 'ADMINISTRADOR',
      icon: 'monitoring',
    },
  ];

  // Paleta de colores ajustada
  const colors = isDark
    ? {
        bg: '#09090b',
        bgCard: '#141417',
        bgInner: '#1c1c21',
        border: 'rgba(255, 255, 255, 0.08)',
        inputBorder: '#2e2e36',
        inputBg: '#18181c',
        inputText: '#ffffff',
        title: '#ffffff',
        textMuted: '#94a3b8',
        btnPrimaryBg: '#3b82f6',
        btnPrimaryText: '#ffffff',
        btnSecondaryBg: '#222228',
        btnSecondaryText: '#e2e8f0',
        btnSecondaryBorder: 'rgba(255, 255, 255, 0.12)',
        navActiveBg: '#222228',
        navActiveText: '#ffffff',
        navInactiveText: '#94a3b8',
      }
    : {
        bg: '#ffffff',
        bgCard: '#ffffff',
        bgInner: '#f8fafc',
        border: '#e2e8f0',
        inputBorder: '#cbd5e1',
        inputBg: '#ffffff',
        inputText: '#0f172a',
        title: '#1e1b4b',
        textMuted: '#64748b',
        btnPrimaryBg: '#1e1b4b',
        btnPrimaryText: '#ffffff',
        btnSecondaryBg: '#ffffff',
        btnSecondaryText: '#1e1b4b',
        btnSecondaryBorder: '#e2e8f0',
        navActiveBg: '#f1f5f9',
        navActiveText: '#1e1b4b',
        navInactiveText: '#64748b',
      };

  return (
    <Layout>
      <div style={{ maxWidth: '1360px', width: '100%', margin: isMobile ? '0 auto 32px' : '8px auto 48px', padding: isMobile ? '0' : '0 8px', boxSizing: 'border-box' }}>
        
        {/* Contenedor Principal de Dos Columnas (en móvil pasa a 1 columna con pestañas arriba) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : '260px minmax(0, 1fr)',
            gap: isMobile ? '16px' : '28px',
            alignItems: 'start',
          }}
        >
          
          {/* ── COLUMNA IZQUIERDA (en móvil: barra horizontal de pestañas) ── */}
          <div
            style={{
              backgroundColor: colors.bgCard,
              border: `1px solid ${colors.border}`,
              borderRadius: isMobile ? '14px' : '18px',
              padding: isMobile ? '10px 12px' : '20px 16px',
              boxShadow: isDark ? 'none' : '0 1px 3px rgba(15, 23, 42, 0.04)',
              position: isMobile ? 'static' : 'sticky',
              top: '16px',
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            {!isMobile && (
              <h2
                style={{
                  fontSize: '18px',
                  fontWeight: 800,
                  color: colors.title,
                  margin: '0 0 16px 8px',
                  letterSpacing: '-0.3px',
                }}
              >
                Ajustes
              </h2>
            )}

            <nav
              style={{
                display: 'flex',
                flexDirection: isMobile ? 'row' : 'column',
                gap: isMobile ? '6px' : '4px',
                overflowX: isMobile ? 'auto' : 'visible',
                scrollbarWidth: 'none',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <button
                onClick={() => setActiveTab('perfil')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'perfil' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'perfil' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'perfil' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>person</span>
                Perfil público
              </button>

              <button
                onClick={() => setActiveTab('seguridad')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'seguridad' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'seguridad' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'seguridad' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>lock</span>
                Seguridad & Cuenta
              </button>

              <button
                onClick={() => setActiveTab('permisos')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'permisos' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'permisos' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'permisos' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>verified_user</span>
                Permisos del Rol
              </button>

              <button
                onClick={() => setActiveTab('notificaciones')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'notificaciones' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'notificaciones' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'notificaciones' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>notifications</span>
                Notificaciones
              </button>

              <button
                onClick={() => setActiveTab('vacaciones')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'vacaciones' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'vacaciones' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'vacaciones' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>beach_access</span>
                Vacaciones y permisos
              </button>

              <button
                onClick={() => setActiveTab('nomina')}
                style={{
                  textAlign: 'left',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  border: 'none',
                  backgroundColor: activeTab === 'nomina' ? colors.navActiveBg : 'transparent',
                  color: activeTab === 'nomina' ? colors.navActiveText : colors.navInactiveText,
                  fontWeight: activeTab === 'nomina' ? 700 : 500,
                  fontSize: '13.5px',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>payments</span>
                Mi nómina
              </button>
            </nav>
          </div>

          {/* ── COLUMNA DERECHA: Contenido Principal en tarjeta amplia ── */}
          <div
            style={{
              backgroundColor: colors.bgCard,
              border: `1px solid ${colors.border}`,
              borderRadius: isMobile ? '14px' : '18px',
              padding: isMobile ? '18px 16px' : '28px 32px',
              boxShadow: isDark ? 'none' : '0 1px 3px rgba(15, 23, 42, 0.04)',
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            
            {/* Mensajes de Alerta */}
            {mensajeExito && (
              <div
                style={{
                  padding: '12px 18px',
                  borderRadius: '14px',
                  backgroundColor: isDark ? 'rgba(34, 197, 94, 0.15)' : '#dcfce7',
                  border: '1px solid #22c55e',
                  color: isDark ? '#4ade80' : '#15803d',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>check_circle</span>
                {mensajeExito}
              </div>
            )}

            {mensajeError && (
              <div
                style={{
                  padding: '12px 18px',
                  borderRadius: '14px',
                  backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fee2e2',
                  border: '1px solid #ef4444',
                  color: isDark ? '#f87171' : '#b91c1c',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? '6px' : '10px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>error</span>
                {mensajeError}
              </div>
            )}

            {/* 1. TAB: PERFIL PÚBLICO */}
            {activeTab === 'perfil' && (
              <form onSubmit={handleGuardarPerfil}>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: colors.title,
                    margin: '0 0 28px 0',
                    letterSpacing: '-0.3px',
                  }}
                >
                  Perfil público
                </h3>

                {/* Sección de Foto de Perfil + Identidad + Visor en grande */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: isMobile ? '16px' : '20px',
                    padding: isMobile ? '16px' : '20px 22px',
                    borderRadius: '16px',
                    backgroundColor: colors.bgInner,
                    border: `1px solid ${colors.border}`,
                    marginBottom: isMobile ? '22px' : '28px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? '14px' : '20px', flexWrap: 'wrap', minWidth: 0, flex: '1 1 220px' }}>
                    <div
                      onClick={() => setModalVisualizarFoto(true)}
                      title={fotoUrl ? 'Haz clic para ver la foto en grande' : 'Vista previa de avatar'}
                      style={{
                        width: isMobile ? '78px' : '108px',
                        height: isMobile ? '78px' : '108px',
                        borderRadius: '50%',
                        backgroundColor: isDark ? '#1e3a8a' : '#2563eb',
                        color: '#ffffff',
                        fontSize: isMobile ? '32px' : '42px',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                        boxShadow: '0 10px 26px rgba(13, 59, 142, 0.18)',
                        border: `3px solid ${colors.bgCard}`,
                        flexShrink: 0,
                        cursor: 'pointer',
                        position: 'relative',
                        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = 'scale(1.04)';
                        e.currentTarget.style.boxShadow = '0 14px 30px rgba(13, 59, 142, 0.26)';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = 'scale(1)';
                        e.currentTarget.style.boxShadow = '0 10px 26px rgba(13, 59, 142, 0.18)';
                      }}
                    >
                      {fotoUrl ? (
                        <>
                          <img
                            src={fotoUrl}
                            alt="Perfil"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <div
                            style={{
                              position: 'absolute',
                              inset: 0,
                              backgroundColor: 'rgba(15, 23, 42, 0.38)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: 0,
                              transition: 'opacity 0.2s ease',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
                            onMouseLeave={(e) => (e.currentTarget.style.opacity = '0')}
                          >
                            <span className="material-symbols-outlined" style={{ fontSize: '28px', color: 'white' }}>
                              zoom_in
                            </span>
                          </div>
                        </>
                      ) : (
                        nombre.charAt(0).toUpperCase() || 'U'
                      )}
                    </div>

                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: isMobile ? '15.5px' : '17px', fontWeight: 800, color: colors.title, wordBreak: 'break-word' }}>
                        {`${nombre} ${apellido}`.trim() || 'Usuario Cootranar'}
                      </div>
                      <div style={{ fontSize: '12.5px', color: colors.textMuted, marginTop: '2px', wordBreak: 'break-all' }}>
                        {correo}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: '10.5px',
                            fontWeight: 700,
                            letterSpacing: '0.04em',
                            padding: '3px 10px',
                            borderRadius: '999px',
                            backgroundColor: isDark ? 'rgba(59, 130, 246, 0.2)' : '#dbeafe',
                            color: isDark ? '#93c5fd' : '#0D3B8E',
                          }}
                        >
                          {cargo}
                        </span>
                        <button
                          type="button"
                          onClick={() => setModalVisualizarFoto(true)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: isDark ? '#93c5fd' : '#0D3B8E',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '2px 4px',
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>zoom_in</span>
                          Ver foto en grande
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleFotoChange}
                      accept="image/*"
                      style={{ display: 'none' }}
                    />
                    
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      style={{
                        padding: '9px 16px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: colors.btnPrimaryBg,
                        color: colors.btnPrimaryText,
                        fontSize: '13px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'opacity 0.15s',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '17px' }}>photo_camera</span>
                      Cambiar foto
                    </button>

                    {fotoUrl && (
                      <button
                        type="button"
                        onClick={handleEliminarFoto}
                        style={{
                          padding: '8px 14px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.btnSecondaryBorder}`,
                          backgroundColor: colors.btnSecondaryBg,
                          color: colors.btnSecondaryText,
                          fontSize: '13px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          transition: 'background 0.15s',
                        }}
                      >
                        Eliminar foto
                      </button>
                    )}
                  </div>
                </div>

                {/* Campos del Formulario */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  
                  {/* Fila 1: Primer Nombre & Apellidos */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: isMobile ? '14px' : '18px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Primer Nombre
                      </label>
                      <input
                        type="text"
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                        placeholder="Ej. Juan"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                          transition: 'border-color 0.15s',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Apellidos
                      </label>
                      <input
                        type="text"
                        value={apellido}
                        onChange={(e) => setApellido(e.target.value)}
                        placeholder="Ej. Pérez"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                          transition: 'border-color 0.15s',
                        }}
                      />
                    </div>
                  </div>

                  {/* Fila 2: Correo Electrónico */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                      Correo Electrónico
                    </label>
                    <input
                      type="email"
                      value={correo}
                      onChange={(e) => setCorreo(e.target.value)}
                      placeholder="usuario@cootranar.com"
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.inputBg,
                        color: colors.inputText,
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Fila 3: Cargo / Profesión */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                      Cargo / Rol en Cootranar
                    </label>
                    <input
                      type="text"
                      value={cargo}
                      onChange={(e) => setCargo(e.target.value)}
                      placeholder="Ej. Administrador del Sistema"
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.inputBg,
                        color: colors.inputText,
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Fila 4: Tipo de Documento & Número */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: isMobile ? '14px' : '18px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Tipo de Documento
                      </label>
                      <select
                        value={tipoDocumento}
                        onChange={(e) => setTipoDocumento(e.target.value)}
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      >
                        <option value="CC">Cédula de Ciudadanía (CC)</option>
                        <option value="CE">Cédula de Extranjería (CE)</option>
                        <option value="TI">Tarjeta de Identidad (TI)</option>
                        <option value="PASAPORTE">Pasaporte</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Número de Documento
                      </label>
                      <input
                        type="text"
                        value={documento}
                        onChange={(e) => setDocumento(e.target.value)}
                        placeholder="Ej. 1085294821"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  </div>

                  {/* Fila 5: Teléfono */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                      Teléfono de Contacto
                    </label>
                    <input
                      type="tel"
                      value={telefono}
                      onChange={(e) => setTelefono(e.target.value)}
                      placeholder="Ej. 312 456 7890"
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.inputBg,
                        color: colors.inputText,
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Fila 6: Biografía / Descripción */}
                  <div>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                      Biografía o Descripción
                    </label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Breve descripción de funciones o perfil del colaborador..."
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        borderRadius: '10px',
                        border: `1px solid ${colors.inputBorder}`,
                        backgroundColor: colors.inputBg,
                        color: colors.inputText,
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                        fontFamily: 'inherit',
                        resize: 'vertical',
                      }}
                    />
                  </div>

                  {/* Sección Inferior: Asignación Organizacional */}
                  <div style={{ marginTop: '12px' }}>
                    <h4
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: colors.title,
                        margin: '0 0 14px 0',
                      }}
                    >
                      Asignación Operativa
                    </h4>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '20px', color: colors.textMuted }}>
                          corporate_fare
                        </span>
                        <span style={{ fontSize: '13.5px', color: colors.inputText, fontWeight: 500 }}>
                          Cooperativa: <strong>COOTRANAR R.L.</strong>
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '20px', color: '#22c55e' }}>
                          verified
                        </span>
                        <span style={{ fontSize: '13.5px', color: colors.inputText, fontWeight: 500 }}>
                          Estado: <strong style={{ color: '#16a34a' }}>{perfilDetallado?.estadousuario || 'Usuario Activo y Operativo'}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Botón de Envío (Submit) */}
                  <div style={{ marginTop: '16px' }}>
                    <button
                      type="submit"
                      disabled={saving}
                      style={{
                        padding: '13px 28px',
                        borderRadius: '10px',
                        border: 'none',
                        backgroundColor: colors.btnPrimaryBg,
                        color: colors.btnPrimaryText,
                        fontSize: '14px',
                        fontWeight: 700,
                        cursor: saving ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        width: isMobile ? '100%' : 'auto',
                        gap: '8px',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                        opacity: saving ? 0.7 : 1,
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.opacity = '0.9')}
                      onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                        {saving ? 'hourglass_top' : 'save'}
                      </span>
                      {saving ? 'Guardando...' : 'Guardar cambios'}
                    </button>
                  </div>

                </div>
              </form>
            )}

            {/* 2. TAB: SEGURIDAD & CUENTA */}
            {activeTab === 'seguridad' && (
              <div>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: colors.title,
                    margin: '0 0 24px 0',
                    letterSpacing: '-0.3px',
                  }}
                >
                  Seguridad & Clave
                </h3>

                <div
                  style={{
                    backgroundColor: colors.bgCard,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '16px',
                    padding: '24px',
                    boxShadow: isDark ? '0 4px 16px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.02)',
                    marginBottom: '24px',
                  }}
                >
                  <form onSubmit={handleCambiarPassword} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Contraseña Actual
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Nueva Contraseña
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '13px', fontWeight: 700, color: colors.title, marginBottom: '8px' }}>
                        Confirmar Nueva Contraseña
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repite la contraseña"
                        style={{
                          width: '100%',
                          padding: '12px 16px',
                          borderRadius: '10px',
                          border: `1px solid ${colors.inputBorder}`,
                          backgroundColor: colors.inputBg,
                          color: colors.inputText,
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="checkbox"
                        id="showPass"
                        checked={showPassword}
                        onChange={(e) => setShowPassword(e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                      <label htmlFor="showPass" style={{ fontSize: '13px', color: colors.textMuted, cursor: 'pointer' }}>
                        Mostrar contraseñas
                      </label>
                    </div>

                    <div style={{ marginTop: '8px' }}>
                      <button
                        type="submit"
                        disabled={savingPassword}
                        style={{
                          padding: '12px 24px',
                          borderRadius: '10px',
                          border: 'none',
                          backgroundColor: colors.btnPrimaryBg,
                          color: colors.btnPrimaryText,
                          fontSize: '14px',
                          fontWeight: 700,
                          cursor: savingPassword ? 'not-allowed' : 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          opacity: savingPassword ? 0.7 : 1,
                        }}
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>
                          {savingPassword ? 'hourglass_top' : 'save'}
                        </span>
                        {savingPassword ? 'Actualizando...' : 'Actualizar contraseña'}
                      </button>
                    </div>
                  </form>
                </div>
                <MisAccesos colors={colors} />
              </div>
            )}

            {/* 3. TAB: PERMISOS DEL ROL */}
            {activeTab === 'permisos' && (
              <div>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: colors.title,
                    margin: '0 0 10px 0',
                    letterSpacing: '-0.3px',
                  }}
                >
                  Permisos del Rol
                </h3>
                <p style={{ margin: '0 0 24px 0', fontSize: '13.5px', color: colors.textMuted }}>
                  Módulos y funciones operativas asignadas al rol <strong>{rolActual}</strong>:
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '12px' }}>
                  {permisos.map((p, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: isMobile ? '14px' : '16px 20px',
                        borderRadius: '12px',
                        backgroundColor: colors.bgInner,
                        border: `1px solid ${colors.border}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '12px',
                        opacity: p.activo ? 1 : 0.6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            backgroundColor: p.activo
                              ? isDark ? 'rgba(59, 130, 246, 0.2)' : '#e0e7ff'
                              : isDark ? 'rgba(255, 255, 255, 0.05)' : '#f1f5f9',
                            color: p.activo ? '#3b82f6' : '#94a3b8',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                            {p.icon}
                          </span>
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.title }}>
                            {p.modulo}
                          </h4>
                          <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: colors.textMuted }}>
                            {p.desc}
                          </p>
                        </div>
                      </div>

                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: '12px',
                          backgroundColor: p.activo
                            ? isDark ? 'rgba(34, 197, 94, 0.2)' : '#dcfce7'
                            : isDark ? 'rgba(255, 255, 255, 0.08)' : '#f1f5f9',
                          color: p.activo ? '#16a34a' : '#64748b',
                          fontSize: '11.5px',
                          fontWeight: 700,
                          flexShrink: 0,
                        }}
                      >
                        {p.activo ? 'Habilitado' : 'Restringido'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. TAB: NOTIFICACIONES */}
            {activeTab === 'vacaciones' && <MiGestionHumana />}
            {activeTab === 'nomina' && <MiNomina />}

            {activeTab === 'notificaciones' && (
              <div>
                <h3
                  style={{
                    fontSize: '20px',
                    fontWeight: 800,
                    color: colors.title,
                    margin: '0 0 24px 0',
                    letterSpacing: '-0.3px',
                  }}
                >
                  Notificaciones & Alertas
                </h3>

                <div
                  style={{
                    backgroundColor: colors.bgInner,
                    border: `1px solid ${colors.border}`,
                    borderRadius: '16px',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.title }}>
                        Alertas de Despachos y Viajes
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: colors.textMuted }}>
                        Recibir notificaciones cuando se programe o finalice un despacho
                      </p>
                    </div>
                    <input type="checkbox" defaultChecked style={{ cursor: 'pointer', width: '18px', height: '18px' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <p style={{ margin: 0, fontSize: '14px', fontWeight: 700, color: colors.title }}>
                        Notificaciones de Encomiendas
                      </p>
                      <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: colors.textMuted }}>
                        Avisos al registrar o entregar guías de encomiendas
                      </p>
                    </div>
                    <input type="checkbox" defaultChecked style={{ cursor: 'pointer', width: '18px', height: '18px' }} />
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>

      </div>

      {/* Modal / Lightbox para ver foto de perfil en pantalla completa */}
      {modalVisualizarFoto && (
        <div
          onClick={() => setModalVisualizarFoto(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(9, 13, 24, 0.88)',
            backdropFilter: 'blur(10px)',
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            animation: 'fadeIn 0.2s ease-out',
          }}
        >
          {/* Barra superior de controles */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              top: '24px',
              right: '24px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
            }}
          >
            {fotoUrl && (
              <>
                <button
                  type="button"
                  onClick={() => setZoomFoto((z) => !z)}
                  title={zoomFoto ? 'Ajustar a pantalla' : 'Acercar foto (1.4x)'}
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: zoomFoto ? 'rgba(59, 130, 246, 0.75)' : 'rgba(255, 255, 255, 0.15)',
                    color: 'white',
                    border: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'background 0.15s, transform 0.15s',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>
                    {zoomFoto ? 'zoom_out' : 'zoom_in'}
                  </span>
                </button>

                <a
                  href={fotoUrl}
                  download="foto-perfil-cootranar.jpg"
                  title="Descargar foto original"
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textDecoration: 'none',
                    transition: 'background 0.15s, transform 0.15s',
                  }}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '22px' }}>download</span>
                </a>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setModalVisualizarFoto(false);
                fileInputRef.current?.click();
              }}
              title="Cambiar foto de perfil"
              style={{
                height: '44px',
                padding: '0 16px',
                borderRadius: '999px',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                color: 'white',
                border: '1px solid rgba(255,255,255,0.2)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>photo_camera</span>
              {fotoUrl ? 'Cambiar foto' : 'Subir foto'}
            </button>

            <button
              type="button"
              onClick={() => setModalVisualizarFoto(false)}
              title="Cerrar vista (Esc)"
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                color: 'white',
                border: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'background 0.15s, transform 0.15s',
              }}
            >
              <span className="material-symbols-outlined" style={{ fontSize: '24px' }}>close</span>
            </button>
          </div>

          {/* Contenedor central de la Imagen */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '84vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              position: 'relative',
            }}
          >
            {fotoUrl ? (
              <div style={{ overflow: 'auto', maxWidth: '90vw', maxHeight: '74vh', borderRadius: '24px' }}>
                <img
                  src={fotoUrl}
                  alt="Foto de perfil ampliada"
                  onClick={() => setZoomFoto((z) => !z)}
                  style={{
                    maxWidth: zoomFoto ? 'none' : '100%',
                    maxHeight: zoomFoto ? 'none' : '74vh',
                    width: zoomFoto ? 'min(820px, 88vw)' : 'auto',
                    borderRadius: '24px',
                    boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
                    border: '2px solid rgba(255, 255, 255, 0.14)',
                    objectFit: 'contain',
                    cursor: zoomFoto ? 'zoom-out' : 'zoom-in',
                    transition: 'all 0.2s ease',
                    display: 'block',
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  width: '240px',
                  height: '240px',
                  borderRadius: '50%',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                  fontSize: '96px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
                  border: '4px solid rgba(255, 255, 255, 0.2)',
                }}
              >
                {nombre.charAt(0).toUpperCase() || 'U'}
              </div>
            )}

            <div
              style={{
                marginTop: '16px',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                backdropFilter: 'blur(6px)',
                padding: '6px 16px',
                borderRadius: '20px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span style={{ color: '#ffffff', fontSize: '13px', fontWeight: 700 }}>
                {nombre} {apellido}
              </span>
              <span style={{ color: 'rgba(255, 255, 255, 0.5)', fontSize: '12px' }}>•</span>
              <span style={{ color: '#60a5fa', fontSize: '12px', fontWeight: 600 }}>
                {cargo}
              </span>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};
