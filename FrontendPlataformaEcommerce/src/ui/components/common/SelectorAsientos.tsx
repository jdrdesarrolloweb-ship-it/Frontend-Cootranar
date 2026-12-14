export type EstadoAsiento = 'LIBRE' | 'OCUPADO' | 'RESERVADO' | 'SELECCIONADO';

export interface AsientoConEstado {
  idasientoviaje: number;
  numeroasiento: number;
  piso: number;
  espoltrona: boolean;
  estado: EstadoAsiento;
  precio: number | null;
  esMio?: boolean;
}

interface CeldaDistribucion {
  id: number;
  vacio: boolean;
  esBano: boolean;
  numero: number | null;
  esPasillo: boolean;
  esPoltrona: boolean;
}

interface DistribucionAsientos {
  columnas: number;
  distribucion: CeldaDistribucion[];
}

interface Props {
  distribucion: DistribucionAsientos;
  asientos: AsientoConEstado[];
  onSeleccionar: (asiento: AsientoConEstado) => void;
}

interface EstiloAsientoVisual {
  cojin: string;
  respaldo: string;
  brazos: string;
  texto: string;
  extra: string;
}

const ESTILOS_ASIENTO: Record<EstadoAsiento, EstiloAsientoVisual> = {
  LIBRE: {
    cojin:
      'bg-gradient-to-b from-white to-slate-50 dark:from-slate-700 dark:to-slate-800 border-slate-300/90 dark:border-slate-500/80 group-hover:border-[#0e3a8c] dark:group-hover:border-blue-400 group-hover:from-blue-50/70 group-hover:to-white dark:group-hover:from-slate-600 dark:group-hover:to-slate-700 shadow-[0_2px_4px_rgba(15,23,42,0.08)]',
    respaldo:
      'bg-slate-200/95 dark:bg-slate-600 border-slate-300/90 dark:border-slate-500 group-hover:bg-[#0e3a8c]/15 dark:group-hover:bg-blue-400/25',
    brazos: 'bg-slate-300/85 dark:bg-slate-500/80 group-hover:bg-[#0e3a8c]/55',
    texto: 'text-slate-700 dark:text-slate-100 group-hover:text-[#0e3a8c] dark:group-hover:text-blue-300',
    extra: 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0',
  },
  SELECCIONADO: {
    cojin:
      'bg-gradient-to-b from-emerald-400 to-emerald-500 border-emerald-600 shadow-[0_4px_12px_rgba(16,185,129,0.38)] ring-2 ring-emerald-400/45',
    respaldo: 'bg-emerald-600 border-emerald-700/70',
    brazos: 'bg-emerald-700/75',
    texto: 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]',
    extra: 'cursor-pointer -translate-y-0.5',
  },
  OCUPADO: {
    cojin:
      'bg-gradient-to-b from-[#154bb0] to-[#0e3a8c] border-[#0a2c6b] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] opacity-90',
    respaldo: 'bg-[#082459] border-[#061b42]',
    brazos: 'bg-[#07204f]',
    texto: 'text-white/95',
    extra: 'cursor-not-allowed',
  },
  RESERVADO: {
    cojin:
      'bg-gradient-to-b from-amber-300 to-amber-400 border-amber-500 shadow-[0_2px_6px_rgba(245,158,11,0.28)]',
    respaldo: 'bg-amber-500 border-amber-600/70',
    brazos: 'bg-amber-600/70',
    texto: 'text-amber-950',
    extra: 'cursor-not-allowed',
  },
};

const ESTILO_MI_ASIENTO: EstiloAsientoVisual = {
  cojin:
    'bg-gradient-to-b from-[#154bb0] to-[#0e3a8c] border-amber-400 ring-2 ring-amber-400/55 shadow-[0_4px_12px_rgba(245,158,11,0.32)]',
  respaldo: 'bg-[#082459] border-amber-400/70',
  brazos: 'bg-amber-400/85',
  texto: 'text-white',
  extra: 'cursor-not-allowed',
};

const formatNum = (n: number) => (n < 10 ? `0${n}` : String(n));

export function SelectorAsientos({ distribucion, asientos, onSeleccionar }: Props) {
  const mapaAsientos = new Map<number, AsientoConEstado>();
  for (const a of asientos) mapaAsientos.set(a.numeroasiento, a);

  const { columnas, distribucion: celdas } = distribucion;

  // Dividir en filas según columnas
  const filas: CeldaDistribucion[][] = [];
  for (let i = 0; i < celdas.length; i += columnas) {
    filas.push(celdas.slice(i, i + columnas));
  }

  // Detectar qué columnas son puramente pasillo para darles un ancho proporcional real
  const columnasPasillo = new Set<number>();
  for (let c = 0; c < columnas; c++) {
    const todasPasilloOVacio = filas.every((fila) => {
      const cel = fila[c];
      return !cel || (cel.esPasillo && !cel.esBano) || (cel.vacio && !cel.esBano);
    });
    if (todasPasilloOVacio) columnasPasillo.add(c);
  }

  return (
    <div className="w-full py-1.5 sm:py-2 px-0 sm:px-3 flex justify-center">
      {/* Contenedor exterior con espacio para retrovisores laterales */}
      <div className="relative inline-flex items-stretch max-w-full px-3 sm:px-7">
        {/* Retrovisor lateral izquierdo (Marcopolo G7) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 56"
          className="absolute left-0 top-11 sm:top-12 w-3.5 sm:w-6 h-9 sm:h-12 text-slate-300 dark:text-slate-600 drop-shadow-sm pointer-events-none"
        >
          <path
            d="M27 14 C18 14, 14 16, 11 23 L8 42 C7 47, 12 50, 15 47 L19 31 C20 26, 23 23, 27 22 Z"
            fill="currentColor"
            stroke="rgba(100,116,139,0.45)"
            strokeWidth="1.4"
          />
          <rect x="9.5" y="25" width="5" height="17" rx="2.5" fill="rgba(15,23,42,0.35)" />
        </svg>

        {/* Retrovisor lateral derecho (Marcopolo G7) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 28 56"
          className="absolute right-0 top-11 sm:top-12 w-3.5 sm:w-6 h-9 sm:h-12 text-slate-300 dark:text-slate-600 drop-shadow-sm pointer-events-none"
        >
          <path
            d="M1 14 C10 14, 14 16, 17 23 L20 42 C21 47, 16 50, 13 47 L9 31 C8 26, 5 23, 1 22 Z"
            fill="currentColor"
            stroke="rgba(100,116,139,0.45)"
            strokeWidth="1.4"
          />
          <rect x="13.5" y="25" width="5" height="17" rx="2.5" fill="rgba(15,23,42,0.35)" />
        </svg>

        {/* ── Carrocería del Bus Marcopolo G7 (vista cenital realista) ── */}
        <div className="relative w-full max-w-full rounded-t-[36px] sm:rounded-t-[44px] rounded-b-[24px] sm:rounded-b-[28px] bg-gradient-to-b from-white via-[#f8fafc] to-slate-100 dark:from-slate-800 dark:via-slate-900 dark:to-slate-900 border-[2.5px] sm:border-[3px] border-slate-300/90 dark:border-slate-600/90 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.22),inset_0_0_0_2px_rgba(255,255,255,0.85)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.65)] px-2.5 sm:px-5 pt-2.5 sm:pt-3 pb-3.5 sm:pb-4 sm:min-w-[290px]">
          {/* Parabrisas panorámico delantero curvo */}
          <div className="relative mb-2.5 sm:mb-3">
            <svg
              aria-hidden="true"
              viewBox="0 0 260 44"
              className="w-full h-8 sm:h-10 block"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="windshieldGlass" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0f172a" stopOpacity="0.92" />
                  <stop offset="55%" stopColor="#1e293b" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#334155" stopOpacity="0.72" />
                </linearGradient>
                <linearGradient id="windshieldShine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
                  <stop offset="32%" stopColor="#ffffff" stopOpacity="0.28" />
                  <stop offset="55%" stopColor="#ffffff" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              {/* Marco exterior curvo del parabrisas */}
              <path
                d="M12 38 Q12 10 48 6 L212 6 Q248 10 248 38 Q130 27 12 38 Z"
                fill="url(#windshieldGlass)"
                stroke="#475569"
                strokeWidth="1.5"
              />
              {/* Reflejo sutil de cristal */}
              <path
                d="M28 24 Q36 12 64 10 L196 10 Q224 12 232 24 Q130 16 28 24 Z"
                fill="url(#windshieldShine)"
              />
              {/* Plumillas limpiaparabrisas */}
              <line x1="65" y1="30" x2="112" y2="18" stroke="rgba(226,232,240,0.45)" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="148" y1="30" x2="195" y2="18" stroke="rgba(226,232,240,0.45)" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </div>

          {/* ── Cabina del Conductor (izquierda) + Frente + Puerta de Entrada (derecha) ── */}
          <div className="relative flex items-stretch justify-between gap-1 sm:gap-2 pb-2.5 sm:pb-3 mb-2.5 sm:mb-3 border-b-2 border-dashed border-slate-200/90 dark:border-slate-700/80">
            {/* Cabina del conductor con timón y silla */}
            <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 bg-slate-100/90 dark:bg-slate-800/85 border border-slate-200/90 dark:border-slate-700 rounded-xl sm:rounded-2xl px-1.5 sm:px-2.5 py-1.5 sm:py-2">
              <svg aria-hidden="true" viewBox="0 0 42 46" className="w-6 h-7 sm:w-8 sm:h-9 shrink-0">
                {/* Timón */}
                <circle cx="21" cy="11" r="8.5" fill="none" stroke="#334155" strokeWidth="2.8" className="dark:stroke-slate-300" />
                <line x1="13.5" y1="12" x2="28.5" y2="12" stroke="#475569" strokeWidth="2" className="dark:stroke-slate-400" />
                <line x1="21" y1="12" x2="21" y2="19" stroke="#475569" strokeWidth="2" className="dark:stroke-slate-400" />
                <circle cx="21" cy="11.5" r="2.2" fill="#0e3a8c" />
                {/* Silla del conductor */}
                <rect x="9" y="21" width="24" height="17" rx="5" fill="#475569" className="dark:fill-slate-600" />
                <rect x="11" y="34" width="20" height="7" rx="3" fill="#1e293b" className="dark:fill-slate-500" />
                {/* Apoyabrazos */}
                <rect x="6" y="23" width="3" height="11" rx="1.5" fill="#334155" className="dark:fill-slate-400" />
                <rect x="33" y="23" width="3" height="11" rx="1.5" fill="#334155" className="dark:fill-slate-400" />
              </svg>
              <div className="min-w-0">
                <span className="block text-[8px] sm:text-[9px] font-extrabold uppercase tracking-normal sm:tracking-wider text-slate-600 dark:text-slate-300 leading-tight whitespace-nowrap">
                  Conductor
                </span>
                <span className="block text-[7.5px] sm:text-[8px] font-semibold text-slate-400 dark:text-slate-500 leading-tight">
                  Cabina
                </span>
              </div>
            </div>

            {/* Indicador central Frente / TV */}
            <div className="flex flex-col items-center justify-center px-0.5 sm:px-1 shrink-0 text-slate-400 dark:text-slate-500">
              <span className="material-symbols-outlined text-[15px] sm:text-[17px] leading-none">tv</span>
              <span className="text-[6.5px] sm:text-[7.5px] font-extrabold uppercase tracking-normal sm:tracking-wider mt-0.5 whitespace-nowrap">
                Frente
              </span>
            </div>

            {/* Zona de Entrada / Escalera de abordaje realista a la derecha */}
            <div className="relative flex-1 min-w-0 flex items-center justify-between gap-1 sm:gap-1.5 bg-gradient-to-r from-emerald-50/70 via-slate-50 to-emerald-50/90 dark:from-emerald-950/25 dark:via-slate-800/80 dark:to-emerald-950/35 border border-emerald-200/80 dark:border-emerald-800/50 rounded-xl sm:rounded-2xl pl-1.5 pr-1 sm:pl-2.5 sm:pr-2 py-1.5 sm:py-2">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-0.5 text-[8px] sm:text-[9px] font-extrabold uppercase tracking-normal sm:tracking-wider text-emerald-700 dark:text-emerald-400 leading-tight whitespace-nowrap">
                  <span className="material-symbols-outlined text-[11px] sm:text-[12px] leading-none">west</span>
                  Entrada
                </span>
                <span className="block text-[7.5px] sm:text-[8px] font-semibold text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                  Abordaje
                </span>
              </div>

              {/* Escalones metálicos de acceso (vista superior arquitectónica) */}
              <svg aria-hidden="true" viewBox="0 0 28 34" className="w-5 h-6 sm:w-7 sm:h-8 shrink-0">
                <rect x="2" y="2" width="24" height="30" rx="4" fill="rgba(148,163,184,0.16)" stroke="rgba(100,116,139,0.35)" strokeWidth="1" />
                {/* 3 escalones con franja antideslizante */}
                <rect x="5" y="5" width="18" height="6" rx="1.5" fill="rgba(148,163,184,0.42)" />
                <line x1="7" y1="8" x2="21" y2="8" stroke="rgba(15,23,42,0.28)" strokeWidth="1" strokeDasharray="2 1.5" />
                <rect x="5" y="14" width="18" height="6" rx="1.5" fill="rgba(148,163,184,0.58)" />
                <line x1="7" y1="17" x2="21" y2="17" stroke="rgba(15,23,42,0.3)" strokeWidth="1" strokeDasharray="2 1.5" />
                <rect x="5" y="23" width="18" height="6" rx="1.5" fill="rgba(16,185,129,0.38)" />
                <line x1="7" y1="26" x2="21" y2="26" stroke="rgba(5,150,105,0.65)" strokeWidth="1.2" />
              </svg>
            </div>
          </div>

          {/* ── Cabina de Pasajeros (Filas y Asientos Reclinables Realistas) ── */}
          <div className="relative space-y-2 sm:space-y-2.5 py-1">
            {filas.map((fila, fi) => (
              <div key={fi} className="flex items-center justify-center gap-1 sm:gap-2">
                {fila.map((celda, ci) => {
                  // Baño (WC)
                  if (celda.esBano) {
                    return (
                      <div
                        key={celda.id}
                        title="Baño / WC"
                        className="w-9 h-10 sm:w-11 sm:h-12 shrink-0 rounded-xl bg-slate-200/75 dark:bg-slate-800 border border-slate-300/80 dark:border-slate-600 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400"
                      >
                        <span className="material-symbols-outlined text-sm sm:text-base leading-none">wc</span>
                        <span className="text-[7px] sm:text-[7.5px] font-extrabold uppercase tracking-wider mt-0.5">WC</span>
                      </div>
                    );
                  }

                  // Pasillo / Espacio vacío
                  if (celda.vacio || celda.esPasillo) {
                    const esColumnaPasillo = columnasPasillo.has(ci);
                    return (
                      <div
                        key={celda.id}
                        aria-hidden="true"
                        className={`shrink-0 h-10 sm:h-12 flex items-center justify-center ${
                          esColumnaPasillo ? 'w-4 sm:w-7' : 'w-9 sm:w-11'
                        }`}
                      >
                        {esColumnaPasillo && fi === Math.floor(filas.length / 2) && (
                          <span className="text-[7px] sm:text-[7.5px] font-bold uppercase tracking-[0.22em] text-slate-300 dark:text-slate-600 [writing-mode:vertical-rl] rotate-180 select-none">
                            Pasillo
                          </span>
                        )}
                      </div>
                    );
                  }

                  // Asiento real
                  const asiento = celda.numero != null ? mapaAsientos.get(celda.numero) : undefined;
                  if (!asiento) {
                    return (
                      <div
                        key={celda.id}
                        className="w-9 h-10 sm:w-11 sm:h-12 shrink-0 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[10.5px] sm:text-[11px] font-bold text-slate-400"
                      >
                        {celda.numero != null ? formatNum(celda.numero) : ''}
                      </div>
                    );
                  }

                  const clickable = asiento.estado === 'LIBRE' || asiento.estado === 'SELECCIONADO';
                  const esMiAsiento = Boolean(asiento.esMio && asiento.estado === 'OCUPADO');
                  const visual = esMiAsiento ? ESTILO_MI_ASIENTO : ESTILOS_ASIENTO[asiento.estado];

                  const tooltipAsiento = esMiAsiento
                    ? (celda.esPoltrona ? 'Tu asiento comprado (Poltrona ★)' : 'Tu asiento comprado')
                    : (celda.esPoltrona ? 'Poltrona VIP ★' : `Asiento ${formatNum(asiento.numeroasiento)}`);

                  return (
                    <button
                      key={celda.id}
                      type="button"
                      onClick={() => clickable && onSeleccionar(asiento)}
                      disabled={!clickable}
                      title={tooltipAsiento}
                      aria-label={
                        esMiAsiento
                          ? `Asiento ${asiento.numeroasiento}, tu asiento comprado`
                          : `Asiento ${asiento.numeroasiento}, ${asiento.estado.toLowerCase()}`
                      }
                      className={`group relative w-9 h-10 sm:w-11 sm:h-12 shrink-0 transition-all duration-150 focus:outline-none ${visual.extra}`}
                    >
                      {/* Apoyabrazos izquierdo y derecho */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-1.5 bottom-3 w-[3px] rounded-full transition-colors ${visual.brazos}`}
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute right-0 top-1.5 bottom-3 w-[3px] rounded-full transition-colors ${visual.brazos}`}
                      />

                      {/* Cuerpo acolchado del asiento */}
                      <span
                        className={`absolute inset-x-[2.5px] top-0 bottom-1 rounded-t-xl rounded-b-lg border-[1.5px] flex flex-col items-center justify-between pt-1 pb-1 transition-all ${visual.cojin}`}
                      >
                        {/* Número del asiento */}
                        <span className={`text-[11px] sm:text-xs font-extrabold leading-none tracking-tight mt-0.5 ${visual.texto}`}>
                          {formatNum(asiento.numeroasiento)}
                        </span>

                        {/* Respaldo / cabecero curvo inferior */}
                        <span
                          aria-hidden="true"
                          className={`w-[86%] h-2.5 rounded-md border transition-colors ${visual.respaldo}`}
                        />
                      </span>

                      {/* Insignia "Tu asiento" */}
                      {esMiAsiento && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1.5 -left-1.5 w-4 h-4 rounded-full bg-amber-400 text-[#0e3a8c] flex items-center justify-center text-[10px] font-black shadow-sm leading-none z-10"
                        >
                          ★
                        </span>
                      )}

                      {/* Insignia "Poltrona" */}
                      {celda.esPoltrona && !esMiAsiento && (
                        <span
                          aria-hidden="true"
                          className="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-amber-400 text-amber-950 flex items-center justify-center text-[9px] font-black shadow-sm leading-none z-10"
                        >
                          ★
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {/* ── Parte Trasera del Bus (luces traseras + etiqueta) ── */}
          <div className="mt-4 pt-3 border-t border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
            <span
              aria-hidden="true"
              className="w-7 h-1.5 rounded-full bg-gradient-to-r from-red-500 to-red-400/70 shadow-[0_0_6px_rgba(239,68,68,0.45)]"
            />
            <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-[0.2em]">
              Parte trasera
            </span>
            <span
              aria-hidden="true"
              className="w-7 h-1.5 rounded-full bg-gradient-to-l from-red-500 to-red-400/70 shadow-[0_0_6px_rgba(239,68,68,0.45)]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
