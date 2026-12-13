import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSidebar } from '../../context/SidebarContext';

interface DisenadorAsientosProps {
  capacidad: number;
  onChange: (distribucion: any) => void;
  valorInicial?: any[];
  /** Solo muestra el bus; oculta herramientas de edición (p. ej. detalle de vehículo). */
  soloLectura?: boolean;
}

export default function DisenadorAsientos({ capacidad, onChange, valorInicial, soloLectura = false }: DisenadorAsientosProps) {
  const { theme } = useSidebar();
  const isDark = theme === 'dark';
  // Función auxiliar para generar la distribución inicial basada en la capacidad
  const generarDistribucion = (cap: number) => {
    if (!cap || cap <= 0) return [];
    const nuevosAsientos = [];
    // Un bus estándar tiene filas de 4 asientos (2-pasillo-2)
    // El pasillo está en la columna central (index 2)
    const tieneFila5AlFinal = (cap % 4 !== 0) && (cap > 4);
    const rows = tieneFila5AlFinal ? Math.ceil((cap - 5) / 4) + 1 : Math.ceil(cap / 4);
    
    let numeroAsiento = 0;
    let slotId = 1;
    
    for (let r = 0; r < rows; r++) {
      const esUltimaFila = r === rows - 1;
      const filaDeCinco = esUltimaFila && tieneFila5AlFinal;
      
      for (let c = 0; c < 5; c++) {
        // El pasillo está en la columna 2, excepto si la fila es de 5 asientos
        const esCeldaPasillo = c === 2 && !filaDeCinco;
        
        if (esCeldaPasillo) {
          nuevosAsientos.push({ 
            id: slotId++, 
            numero: null, 
            vacio: true, 
            esPasillo: true,
            esBano: false,
            esPoltrona: false
          });
        } else {
          // Es un espacio potencial para un asiento
          if (numeroAsiento < cap) {
            numeroAsiento++;
            nuevosAsientos.push({ 
              id: slotId++, 
              numero: numeroAsiento, 
              vacio: false, 
              esPasillo: false,
              esBano: false,
              esPoltrona: false
            });
          } else {
            // Espacio de asiento pero ya completamos la capacidad (vacio)
            nuevosAsientos.push({ 
              id: slotId++, 
              numero: null, 
              vacio: true, 
              esPasillo: false,
              esBano: false,
              esPoltrona: false
            });
          }
        }
      }
    }
    return nuevosAsientos;
  };

  // Función para re-numerar asientos de forma secuencial (corrige saltos como 2 -> 4)
  const renumerarAsientos = (arr: any[]) => {
    let nextNum = 1;
    return arr.map(a => {
      if (!a.esPasillo && !a.vacio && !a.esBano) {
        return { ...a, numero: nextNum++ };
      }
      return { ...a, numero: null };
    });
  };

  const [asientos, setAsientos] = useState<any[]>(() => {
    let base = [];
    if (valorInicial && Array.isArray(valorInicial) && valorInicial.length > 0) {
      base = valorInicial;
    } else {
      base = generarDistribucion(capacidad);
    }
    // Siempre aplicamos una re-numeración al inicio para corregir datos antiguos corruptos
    return renumerarAsientos(base);
  });

  const [nextId, setNextId] = useState(() => {
    const arr = asientos.length > 0 ? asientos : [];
    if (arr.length > 0) {
      return Math.max(...arr.map((a: any) => a.id || 0), 0) + 1;
    }
    return capacidad + 1;
  });

  // Efecto para actualizar los asientos si la capacidad cambia desde el paso anterior
  const isUpdatingFromCapacity = useRef(false);
  
  useEffect(() => {
    if (soloLectura) return;
    if (capacidad > 0) {
      setAsientos(prev => {
        const cantActual = prev.filter(a => !a.esPasillo && !a.vacio && !a.esBano).length;
        if (cantActual !== capacidad) {
          isUpdatingFromCapacity.current = true;
          const nuevaDistribucion = generarDistribucion(capacidad);
          setNextId(nuevaDistribucion.length + 1);
          // Usar requestAnimationFrame para asegurar que el flag se resetea después del render
          requestAnimationFrame(() => {
            isUpdatingFromCapacity.current = false;
          });
          return nuevaDistribucion;
        }
        return prev;
      });
    }
  }, [capacidad, soloLectura]);

  const [modo, setModo] = useState<'normal' | 'editar' | 'vaciar' | 'baño' | 'poltrona' | 'insertar'>('normal');
  const columnas = 5;

  // Notificar al padre solo cuando los asientos cambien, usando un ref para evitar bucles
  const prevAsientosRef = useRef<string>('');
  
  useEffect(() => {
    if (soloLectura) return;
    if (onChange && asientos.length > 0 && !isUpdatingFromCapacity.current) {
      const asientosStr = JSON.stringify(asientos);
      if (asientosStr !== prevAsientosRef.current) {
        prevAsientosRef.current = asientosStr;
        onChange({ distribucion: asientos, columnas });
      }
    }
  }, [asientos, onChange, columnas, soloLectura]);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, id: number) => {
    if (soloLectura) return;
    if (modo === 'editar' || modo === 'baño') return;
    e.dataTransfer.setData('sourceId', id.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetId: number) => {
    if (soloLectura) return;
    if (modo === 'editar' || modo === 'baño') return;
    e.preventDefault();
    const sourceIdStr = e.dataTransfer.getData('sourceId');
    if (!sourceIdStr) return;
    const sourceId = parseInt(sourceIdStr, 10);
    
    if (sourceId === targetId) return;

    setAsientos(prev => {
      const newAsientos = [...prev];
      const sourceIdx = newAsientos.findIndex(a => a.id === sourceId);
      const targetIdx = newAsientos.findIndex(a => a.id === targetId);

      if (sourceIdx !== -1 && targetIdx !== -1) {
        const temp = { ...newAsientos[sourceIdx] };
        newAsientos[sourceIdx] = {
           ...newAsientos[sourceIdx],
           numero: newAsientos[targetIdx].numero,
           esPasillo: newAsientos[targetIdx].esPasillo,
           vacio: newAsientos[targetIdx].vacio,
           esBano: newAsientos[targetIdx].esBano
        };
        newAsientos[targetIdx] = {
           ...newAsientos[targetIdx],
           numero: temp.numero,
           esPasillo: temp.esPasillo,
           vacio: temp.vacio,
           esBano: temp.esBano
        };
      }
      return newAsientos;
    });
  };

  const interactuarAsiento = (id: number, event?: React.MouseEvent<HTMLDivElement>) => {
    if (soloLectura) return;
    if (modo === 'editar') return;
    const asiento = asientos.find(a => a.id === id);
    if (!asiento) return;

    // Animación de click
    if (event?.currentTarget) {
      gsap.fromTo(
        event.currentTarget,
        { scale: 0.9, rotation: -5 },
        { scale: 1, rotation: 0, duration: 0.3, ease: 'back.out(1.7)' }
      );
    }

    // Modo insertar: insertar un nuevo asiento en la posición seleccionada
    if (modo === 'insertar') {
      const idx = asientos.findIndex(a => a.id === id);
      if (idx === -1) return;
      
      setAsientos(prev => {
        const nuevos = [...prev];
        const nuevoAsiento = {
          id: nextId,
          esPasillo: false,
          vacio: false,
          numero: Math.max(0, ...prev.filter(a => !a.esPasillo && !a.esBano && !isNaN(Number(a.numero))).map(a => Number(a.numero))) + 1,
          esBano: false,
          esPoltrona: false
        };
        nuevos.splice(idx, 0, nuevoAsiento);
        setNextId(nextId + 1);
        return renumerarAsientos(nuevos);
      });
      setModo('normal'); // Volver al modo normal después de insertar
      return;
    }

    if (modo === 'vaciar') {
      setAsientos(prev => {
        const next = prev.map(a =>
          a.id === id ? { ...a, esPasillo: !a.esPasillo, vacio: !a.esPasillo, esBano: false, esPoltrona: false } : a
        );
        return renumerarAsientos(next);
      });
    } else if (modo === 'poltrona') {
      // Alternar el estado de poltrona solo si es un asiento válido (no pasillo, no vacío, no baño)
      if (!asiento.esPasillo && !asiento.vacio && !asiento.esBano) {
        setAsientos(prev =>
          prev.map(a =>
            a.id === id ? { ...a, esPoltrona: !a.esPoltrona } : a
          )
        );
      }
    } else if (modo === 'baño') {
      const idx = asientos.findIndex(a => a.id === id);
      if (idx === -1) return;
      const col = idx % 5;
      
      let idsToToggle: number[] = [id];
      if (col === 0) idsToToggle.push(asientos[idx + 1]?.id);
      else if (col === 1) idsToToggle.push(asientos[idx - 1]?.id);
      else if (col === 3) idsToToggle.push(asientos[idx + 1]?.id);
      else if (col === 4) idsToToggle.push(asientos[idx - 1]?.id);
      
      setAsientos(prev => {
        const next = prev.map(a =>
          idsToToggle.includes(a.id) ? { 
            ...a, 
            esBano: !a.esBano, 
            esPasillo: false, 
            vacio: true, 
            numero: null,
            esPoltrona: false
          } : a
        );
        return renumerarAsientos(next);
      });
    }
  };

  const cambiarNumeroEnVivo = (id: number, nuevoNum: string) => {
    setAsientos(prev => prev.map(a =>
      a.id === id ? { ...a, numero: nuevoNum, vacio: false, esBano: false, esPoltrona: a.esPoltrona || false } : a
    ));
  };



  const eliminarUltimo = () => {
    setAsientos(prev => {
      if (prev.length === 0) return prev;
      let nuevos = [...prev];
      nuevos.pop();
      if (nuevos.length > 0 && nuevos[nuevos.length - 1].esPasillo) {
        nuevos.pop();
      }
      return nuevos;
    });
  };

  const toggleAsientoCentralFondo = () => {
    setAsientos(prev => {
      let lastCentralIndex = -1;
      for (let i = prev.length - 1; i >= 0; i--) {
        if (i % 5 === 2) {
          lastCentralIndex = i;
          break;
        }
      }
      if (lastCentralIndex !== -1) {
        let nuevos = [...prev];
        const target = nuevos[lastCentralIndex];
        const willBeSeat = target.esPasillo;
        nuevos[lastCentralIndex] = {
          ...target,
          esPasillo: !willBeSeat,
          vacio: !willBeSeat,
          esBano: false,
          esPoltrona: false,
          numero: willBeSeat
            ? (Math.max(0, ...prev.filter(x => !x.esPasillo && !x.esBano && !isNaN(Number(x.numero))).map(x => Number(x.numero))) + 1)
            : null
        };
        return nuevos;
      }
      return prev;
    });
  };

  const totalSillas = asientos.filter((a) => !a.esPasillo && !a.vacio && !a.esBano).length;
  const totalPoltronas = asientos.filter((a) => a.esPoltrona && !a.vacio && !a.esPasillo && !a.esBano).length;
  const totalBanos = asientos.filter((a, idx) => a.esBano && (idx % 5 === 0 || idx % 5 === 3)).length;
  const totalFilas = Math.ceil(asientos.length / columnas);

  const herramientas: {
    id: typeof modo;
    label: string;
    icono: string;
    desc: string;
    activeClass: string;
  }[] = [
    {
      id: 'normal',
      label: 'Arrastrar',
      icono: 'drag_indicator',
      desc: 'Arrastra sillas para intercambiar posiciones',
      activeClass: 'bg-[#0D3B8E] text-white border-[#0D3B8E] shadow-sm',
    },
    {
      id: 'poltrona',
      label: 'Poltrona ★',
      icono: 'star',
      desc: 'Marca o desmarca asientos premium',
      activeClass: 'bg-amber-400 text-amber-950 border-amber-500 shadow-sm',
    },
    {
      id: 'editar',
      label: 'Editar #',
      icono: 'edit',
      desc: 'Edita el número de cualquier silla',
      activeClass: 'bg-blue-600 text-white border-blue-600 shadow-sm',
    },
    {
      id: 'vaciar',
      label: 'Pasillo / Vaciar',
      icono: 'ink_eraser',
      desc: 'Convierte una posición en pasillo o vacío',
      activeClass: 'bg-rose-600 text-white border-rose-600 shadow-sm',
    },
    {
      id: 'baño',
      label: 'Baño WC',
      icono: 'wc',
      desc: 'Coloca o quita un módulo de baño (2 espacios)',
      activeClass: 'bg-purple-600 text-white border-purple-600 shadow-sm',
    },
    {
      id: 'insertar',
      label: 'Insertar +',
      icono: 'add_circle',
      desc: 'Haz clic en una posición para insertar un asiento',
      activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-sm',
    },
  ];

  const herramientaActiva = herramientas.find((h) => h.id === modo);

  return (
    <div className={`w-full grid grid-cols-1 ${soloLectura ? '' : 'lg:grid-cols-[minmax(0,1.15fr)_minmax(270px,0.85fr)]'} gap-5 items-start`}>
      {/* ── IZQUIERDA: Mapa Realista Marcopolo G7 ── */}
      <div
        style={{
          backgroundColor: isDark ? '#0f1014' : '#f8fafc',
          border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #e2e8f0',
          borderRadius: '22px',
          padding: '20px 14px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          backgroundImage: isDark
            ? 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)'
            : 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '20px 20px',
          overflowX: 'auto',
        }}
      >
        <div className="relative inline-flex items-stretch px-5 sm:px-7">
          {/* Retrovisor izquierdo */}
          <svg
            aria-hidden="true"
            viewBox="0 0 28 56"
            className="absolute left-0 top-12 w-5 sm:w-6 h-12 text-slate-300 dark:text-slate-600 drop-shadow-sm pointer-events-none"
          >
            <path
              d="M27 14 C18 14, 14 16, 11 23 L8 42 C7 47, 12 50, 15 47 L19 31 C20 26, 23 23, 27 22 Z"
              fill="currentColor"
              stroke="rgba(100,116,139,0.45)"
              strokeWidth="1.4"
            />
            <rect x="9.5" y="25" width="5" height="17" rx="2.5" fill="rgba(15,23,42,0.35)" />
          </svg>

          {/* Retrovisor derecho */}
          <svg
            aria-hidden="true"
            viewBox="0 0 28 56"
            className="absolute right-0 top-12 w-5 sm:w-6 h-12 text-slate-300 dark:text-slate-600 drop-shadow-sm pointer-events-none"
          >
            <path
              d="M1 14 C10 14, 14 16, 17 23 L20 42 C21 47, 16 50, 13 47 L9 31 C8 26, 5 23, 1 22 Z"
              fill="currentColor"
              stroke="rgba(100,116,139,0.45)"
              strokeWidth="1.4"
            />
            <rect x="13.5" y="25" width="5" height="17" rx="2.5" fill="rgba(15,23,42,0.35)" />
          </svg>

          {/* Carrocería del Bus Marcopolo G7 */}
          <div
            style={{
              width: '100%',
              minWidth: '290px',
              maxWidth: '355px',
              borderRadius: '44px 44px 28px 28px',
              background: isDark
                ? 'linear-gradient(180deg, #18181f 0%, #111116 100%)'
                : 'linear-gradient(180deg, #ffffff 0%, #f8fafc 55%, #f1f5f9 100%)',
              border: isDark ? '3px solid #3f3f46' : '3px solid #cbd5e1',
              boxShadow: isDark
                ? '0 20px 44px -12px rgba(0,0,0,0.75)'
                : '0 20px 44px -12px rgba(15,23,42,0.18)',
              padding: '12px 16px 16px',
            }}
          >
            {/* Parabrisas curvo */}
            <svg aria-hidden="true" viewBox="0 0 260 44" className="w-full h-9 block mb-3" preserveAspectRatio="none">
              <defs>
                <linearGradient id="adminWindshield" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#334155" stopOpacity="0.72" />
                </linearGradient>
              </defs>
              <path d="M12 38 Q12 10 48 6 L212 6 Q248 10 248 38 Q130 27 12 38 Z" fill="url(#adminWindshield)" stroke="#475569" strokeWidth="1.5" />
              <line x1="65" y1="30" x2="112" y2="18" stroke="rgba(226,232,240,0.45)" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="148" y1="30" x2="195" y2="18" stroke="rgba(226,232,240,0.45)" strokeWidth="1.6" strokeLinecap="round" />
            </svg>

            {/* Cabina Conductor + Frente + Entrada */}
            <div
              className="flex items-stretch justify-between gap-2 pb-3 mb-3"
              style={{ borderBottom: isDark ? '2px dashed #27272a' : '2px dashed #e2e8f0' }}
            >
              <div
                className="flex-1 min-w-0 flex items-center gap-2 rounded-2xl px-2.5 py-2"
                style={{
                  backgroundColor: isDark ? '#1e1e26' : '#f1f5f9',
                  border: isDark ? '1px solid #2e2e38' : '1px solid #e2e8f0',
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 42 46" className="w-8 h-9 shrink-0">
                  <circle cx="21" cy="11" r="8.5" fill="none" stroke={isDark ? '#cbd5e1' : '#334155'} strokeWidth="2.8" />
                  <line x1="13.5" y1="12" x2="28.5" y2="12" stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth="2" />
                  <line x1="21" y1="12" x2="21" y2="19" stroke={isDark ? '#94a3b8' : '#475569'} strokeWidth="2" />
                  <circle cx="21" cy="11.5" r="2.2" fill="#0D3B8E" />
                  <rect x="9" y="21" width="24" height="17" rx="5" fill={isDark ? '#52525b' : '#475569'} />
                  <rect x="11" y="34" width="20" height="7" rx="3" fill={isDark ? '#3f3f46' : '#1e293b'} />
                </svg>
                <div className="min-w-0">
                  <span className="block text-[9px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 leading-tight truncate">
                    Conductor
                  </span>
                  <span className="block text-[8px] font-semibold text-slate-400">Cabina</span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center px-1 shrink-0 text-slate-400">
                <span className="material-symbols-outlined text-[16px] leading-none">tv</span>
                <span className="text-[7.5px] font-extrabold uppercase tracking-wider mt-0.5">Frente</span>
              </div>

              <div
                className="flex-1 min-w-0 flex items-center justify-between gap-1.5 rounded-2xl pl-2.5 pr-2 py-2"
                style={{
                  backgroundColor: isDark ? 'rgba(16, 185, 129, 0.12)' : '#ecfdf5',
                  border: isDark ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid #a7f3d0',
                }}
              >
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 leading-tight">
                    <span className="material-symbols-outlined text-[11px] leading-none">west</span>
                    Entrada
                  </span>
                  <span className="block text-[8px] font-semibold text-slate-500 dark:text-slate-400">Abordaje</span>
                </div>
                <svg aria-hidden="true" viewBox="0 0 28 34" className="w-6 h-7 shrink-0">
                  <rect x="2" y="2" width="24" height="30" rx="4" fill="rgba(148,163,184,0.16)" stroke="rgba(100,116,139,0.35)" strokeWidth="1" />
                  <rect x="5" y="5" width="18" height="6" rx="1.5" fill="rgba(148,163,184,0.45)" />
                  <rect x="5" y="14" width="18" height="6" rx="1.5" fill="rgba(148,163,184,0.6)" />
                  <rect x="5" y="23" width="18" height="6" rx="1.5" fill="rgba(16,185,129,0.4)" />
                </svg>
              </div>
            </div>

            {/* Grilla de asientos realistas (5 columnas: 2 + pasillo + 2) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr 0.68fr 1fr 1fr',
                rowGap: '10px',
                columnGap: '6px',
                paddingBottom: '8px',
              }}
            >
              {asientos.map((asiento, idx) => {
                const esAsientoReal = !asiento.esPasillo && !asiento.vacio && !asiento.esBano;
                const col = idx % 5;

                // Baño (unido en 2 columnas si es inicio de pareja)
                if (asiento.esBano) {
                  if ((col === 1 || col === 4) && asientos[idx - 1]?.esBano) return null;
                  const spanTwo = (col === 0 && asientos[idx + 1]?.esBano) || (col === 3 && asientos[idx + 1]?.esBano);
                  return (
                    <div
                      key={asiento.id}
                      onClick={(e) => interactuarAsiento(asiento.id, e)}
                      title={soloLectura ? 'Baño / WC' : 'Clic en modo Baño para quitar'}
                      style={{
                        gridColumn: spanTwo ? 'span 2' : 'span 1',
                        height: '46px',
                        borderRadius: '12px',
                        backgroundColor: isDark ? 'rgba(168, 85, 247, 0.16)' : '#f3e8ff',
                        border: isDark ? '1.5px solid rgba(192, 132, 252, 0.45)' : '1.5px solid #d8b4fe',
                        color: isDark ? '#d8b4fe' : '#7e22ce',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                        fontSize: '11px',
                        fontWeight: 800,
                        cursor: soloLectura ? 'default' : 'pointer',
                      }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: '18px' }}>wc</span>
                      <span>WC</span>
                    </div>
                  );
                }

                // Pasillo / Vacío
                if (asiento.esPasillo || asiento.vacio) {
                  const esColCentral = col === 2;
                  return (
                    <div
                      key={asiento.id}
                      draggable={!soloLectura && modo === 'normal'}
                      onDragStart={(e) => handleDragStart(e, asiento.id)}
                      onDragOver={(e) => !soloLectura && e.preventDefault()}
                      onDrop={(e) => handleDrop(e, asiento.id)}
                      onClick={(e) => interactuarAsiento(asiento.id, e)}
                      title={soloLectura ? undefined : 'Pasillo / Espacio vacío'}
                      style={{
                        height: '46px',
                        borderRadius: '10px',
                        border:
                          !soloLectura && (modo === 'vaciar' || modo === 'insertar' || modo === 'baño')
                            ? isDark
                              ? '1.5px dashed rgba(148,163,184,0.35)'
                              : '1.5px dashed #cbd5e1'
                            : '1px dashed transparent',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: soloLectura ? 'default' : 'pointer',
                      }}
                    >
                      {esColCentral && idx === Math.floor(asientos.length / 2 / 5) * 5 + 2 && (
                        <span
                          style={{
                            fontSize: '8px',
                            fontWeight: 800,
                            letterSpacing: '0.2em',
                            color: isDark ? '#3f3f46' : '#cbd5e1',
                            writingMode: 'vertical-rl',
                            transform: 'rotate(180deg)',
                          }}
                        >
                          PASILLO
                        </span>
                      )}
                    </div>
                  );
                }

                // Asiento Realista Esculpido
                const esPoltrona = Boolean(asiento.esPoltrona);
                const numStr = Number(asiento.numero) < 10 && !isNaN(Number(asiento.numero))
                  ? `0${asiento.numero}`
                  : String(asiento.numero ?? '');

                return (
                  <div
                    key={asiento.id}
                    draggable={!soloLectura && modo === 'normal'}
                    onDragStart={(e) => handleDragStart(e, asiento.id)}
                    onDragOver={(e) => !soloLectura && e.preventDefault()}
                    onDrop={(e) => handleDrop(e, asiento.id)}
                    onClick={(e) => interactuarAsiento(asiento.id, e)}
                    title={
                      soloLectura
                        ? `Asiento ${numStr}${esPoltrona ? ' (Poltrona ★)' : ''}`
                        : `Asiento ${numStr}${esPoltrona ? ' (Poltrona)' : ''} · Modo: ${herramientaActiva?.label}`
                    }
                    style={{
                      position: 'relative',
                      height: '46px',
                      cursor: soloLectura ? 'default' : modo === 'normal' ? 'grab' : 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '6px',
                        bottom: '10px',
                        width: '3px',
                        borderRadius: '999px',
                        backgroundColor: esPoltrona ? '#f59e0b' : isDark ? '#52525b' : '#94a3b8',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        right: 0,
                        top: '6px',
                        bottom: '10px',
                        width: '3px',
                        borderRadius: '999px',
                        backgroundColor: esPoltrona ? '#f59e0b' : isDark ? '#52525b' : '#94a3b8',
                      }}
                    />

                    <div
                      style={{
                        position: 'absolute',
                        left: '2.5px',
                        right: '2.5px',
                        top: 0,
                        bottom: '2px',
                        borderRadius: '11px 11px 8px 8px',
                        background: esPoltrona
                          ? isDark
                            ? 'linear-gradient(180deg, rgba(245,158,11,0.3) 0%, rgba(217,119,6,0.22) 100%)'
                            : 'linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)'
                          : isDark
                            ? 'linear-gradient(180deg, #27272f 0%, #1c1c23 100%)'
                            : 'linear-gradient(180deg, #ffffff 0%, #eff6ff 100%)',
                        border: esPoltrona
                          ? '1.5px solid #f59e0b'
                          : isDark
                            ? '1.5px solid #3f3f46'
                            : '1.5px solid #93c5fd',
                        boxShadow: '0 2px 4px rgba(15,23,42,0.08)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '3px 2px 3px',
                      }}
                    >
                      {modo === 'editar' && !soloLectura && esAsientoReal ? (
                        <input
                          type="text"
                          value={asiento.numero ?? ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => cambiarNumeroEnVivo(asiento.id, e.target.value)}
                          style={{
                            width: '100%',
                            textAlign: 'center',
                            fontSize: '11px',
                            fontWeight: 800,
                            border: 'none',
                            outline: 'none',
                            background: 'transparent',
                            color: esPoltrona ? '#92400e' : isDark ? '#f8fafc' : '#0D3B8E',
                            padding: 0,
                          }}
                        />
                      ) : (
                        <span
                          style={{
                            fontSize: '11.5px',
                            fontWeight: 800,
                            lineHeight: 1.1,
                            color: esPoltrona
                              ? isDark ? '#fcd34d' : '#92400e'
                              : isDark ? '#e2e8f0' : '#0D3B8E',
                          }}
                        >
                          {numStr}
                        </span>
                      )}

                      <span
                        aria-hidden="true"
                        style={{
                          width: '86%',
                          height: '9px',
                          borderRadius: '5px',
                          backgroundColor: esPoltrona
                            ? isDark ? 'rgba(245,158,11,0.55)' : '#fbbf24'
                            : isDark ? '#3f3f46' : '#bfdbfe',
                        }}
                      />
                    </div>

                    {esPoltrona && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: '-5px',
                          right: '-4px',
                          width: '15px',
                          height: '15px',
                          borderRadius: '50%',
                          backgroundColor: '#f59e0b',
                          color: '#ffffff',
                          fontSize: '9px',
                          fontWeight: 900,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                        }}
                      >
                        ★
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Parte trasera con luces rojas */}
            <div
              className="mt-3 pt-2.5 flex items-center justify-between gap-2"
              style={{ borderTop: isDark ? '1px solid #27272a' : '1px solid #e2e8f0' }}
            >
              <span className="w-7 h-1.5 rounded-full bg-red-500/80" />
              <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-slate-400">
                Parte trasera
              </span>
              <span className="w-7 h-1.5 rounded-full bg-red-500/80" />
            </div>
          </div>
        </div>
      </div>

      {/* ── DERECHA: Panel de Herramientas de Configuración (oculto en soloLectura) ── */}
      {!soloLectura && (
        <div
          style={{
            backgroundColor: isDark ? '#141418' : '#ffffff',
            border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #e2e8f0',
            borderRadius: '22px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            gap: '18px',
          }}
        >
          <div>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a' }}>
              Herramientas de Configuración
            </h4>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: isDark ? '#94a3b8' : '#64748b' }}>
              {herramientaActiva?.desc}
            </p>
          </div>

          <div>
            <span className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Modo de edición
            </span>
            <div className="grid grid-cols-2 gap-2">
              {herramientas.map((h) => {
                const activo = modo === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setModo(activo && h.id !== 'normal' ? 'normal' : h.id)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      activo
                        ? h.activeClass
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#0D3B8E]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[17px]">{h.icono}</span>
                    <span className="truncate">{h.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Estructura del bus
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={toggleAsientoCentralFondo}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#0D3B8E] transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-[#0D3B8E] dark:text-blue-400">weekend</span>
                +Silla fondo
              </button>
              <button
                type="button"
                onClick={eliminarUltimo}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-rose-600 dark:text-rose-400 hover:border-rose-400 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">remove_circle</span>
                Quitar último
              </button>
            </div>
          </div>

          <div
            style={{
              borderRadius: '16px',
              padding: '14px',
              backgroundColor: isDark ? '#1b1b22' : '#f8fafc',
              border: isDark ? '1px solid rgba(255,255,255,0.06)' : '1px solid #e2e8f0',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '8px',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: isDark ? '#f8fafc' : '#0D3B8E' }}>
                {totalSillas}
              </div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Sillas
              </div>
            </div>
            <div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#d97706' }}>
                {totalPoltronas}
              </div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                Poltronas
              </div>
            </div>
            <div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: isDark ? '#c084fc' : '#7e22ce' }}>
                {totalBanos > 0 ? totalBanos : totalFilas}
              </div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                {totalBanos > 0 ? 'Baños WC' : 'Filas'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
