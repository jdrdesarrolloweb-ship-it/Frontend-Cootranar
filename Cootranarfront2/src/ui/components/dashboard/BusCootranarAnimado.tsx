import React, { useEffect, useRef, useState } from 'react';
import busCootranarSide from '../../../assets/bus-cootranar-side.png';
import wheelFront from '../../../assets/bus-wheel-front.png';
import wheelRear from '../../../assets/bus-wheel-rear.png';

/** Parte del bus que se resalta cuando el usuario pasa el mouse por una tarjeta. */
export type ParteBus = 'brillo' | 'ruedas' | 'faros' | 'silueta';

interface BusCootranarAnimadoProps {
  /**
   * Al montar, el bus llega y se estaciona (y repite el ciclo si loop = true).
   * Cuando esta clave cambia (periodo, filtros, bus seleccionado o botón repetir),
   * el bus arranca, sale de cuadro y vuelve a entrar.
   */
  triggerKey: string | number;
  zoom?: number;
  isDark?: boolean;
  /** Parte del bus a resaltar (hover en las tarjetas). */
  resaltar?: ParteBus | null;
  /**
   * Se llama cuando el bus queda estacionado tras montar o cambiar la clave
   * (no en cada vuelta del loop, para no re-animar las tarjetas).
   */
  onEstacionado?: () => void;
  /** Si es true, el bus repite el ciclo: llega, espera, arranca y sale. */
  loop?: boolean;
  /** Tiempo estacionado antes de volver a arrancar en el loop (ms). */
  pausaMs?: number;
}

type Fase = 'llegada' | 'estacionado' | 'salida';

const LLEGADA_MS = 2400;
const SALIDA_MS = 1400;
/** Ciclo del reflejo de luz cuando el bus está estacionado. */
const BRILLO_CICLO = '9s';

const prefiereMenosMovimiento = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const KEYFRAMES = `
/* ── Llegada (una sola vez): entra desacelerando, frena con cabeceo y queda estacionado ── */
@keyframes cootranarBusArrive {
  0%   { transform: translate3d(108%, 0, 0); animation-timing-function: cubic-bezier(0.2, 0.62, 0.32, 1); }
  86%  { transform: translate3d(-0.9%, 0, 0); animation-timing-function: ease-in-out; }
  94%  { transform: translate3d(0.2%, 0, 0); animation-timing-function: ease-in-out; }
  100% { transform: translate3d(0, 0, 0); }
}
@keyframes cootranarBusFadeIn {
  0%   { opacity: 0; }
  8%, 100% { opacity: 1; }
}
@keyframes cootranarWheelArrive {
  0%   { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.2, 0.62, 0.32, 1); }
  86%  { transform: rotate(-1810deg); animation-timing-function: ease-in-out; }
  94%  { transform: rotate(-1797deg); animation-timing-function: ease-in-out; }
  100% { transform: rotate(-1800deg); }
}
@keyframes cootranarSuspArrive {
  0%   { transform: translate3d(0, 0, 0) rotate(0deg); }
  20%  { transform: translate3d(0, -1.4px, 0) rotate(-0.15deg); }
  40%  { transform: translate3d(0, 0.9px, 0) rotate(0.18deg); }
  60%  { transform: translate3d(0, -0.8px, 0) rotate(-0.1deg); }
  76%  { transform: translate3d(0, 0.6px, 0) rotate(-0.4deg); }
  86%  { transform: translate3d(0, 2.6px, 0) rotate(-1.6deg); }
  92%  { transform: translate3d(0, -1.2px, 0) rotate(0.7deg); }
  97%  { transform: translate3d(0, 0.3px, 0) rotate(-0.18deg); }
  100% { transform: translate3d(0, 0, 0) rotate(0deg); }
}
@keyframes cootranarShadowArrive {
  0%, 76% { transform: scaleX(1); opacity: 1; }
  86%     { transform: translateX(-1%) scaleX(1.03); opacity: 1.0; }
  94%     { transform: translateX(0.3%) scaleX(0.99); opacity: 0.92; }
  100%    { transform: none; opacity: 1; }
}
@keyframes cootranarBrakeArrive {
  0%, 62% { opacity: 0; transform: scale(0.7); }
  72%     { opacity: 1; transform: scale(1.12); }
  92%     { opacity: 0.9; transform: scale(1.04); }
  100%    { opacity: 0; transform: scale(0.8); }
}
@keyframes cootranarHeadArrive {
  0%, 84% { opacity: 0.85; }
  100%    { opacity: 0; }
}
@keyframes cootranarStreakArrive {
  0%   { opacity: 0; transform: translateX(-10%); }
  10%  { opacity: 0.55; }
  70%  { opacity: 0.3; transform: translateX(30%); }
  90%, 100% { opacity: 0; transform: translateX(45%); }
}
@keyframes cootranarPuffArrive {
  0%, 80% { opacity: 0; transform: translate3d(0, 0, 0) scale(0.4); }
  86%     { opacity: 0.42; transform: translate3d(14px, -3px, 0) scale(1); }
  100%    { opacity: 0; transform: translate3d(44px, -11px, 0) scale(1.7); }
}

/* ── Salida (al cambiar periodo o datos): arranca acelerando y sale por la izquierda ── */
@keyframes cootranarBusDepart {
  0%   { transform: translate3d(0, 0, 0); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  100% { transform: translate3d(-115%, 0, 0); }
}
@keyframes cootranarBusFadeOut {
  0%, 78% { opacity: 1; }
  100%    { opacity: 0; }
}
@keyframes cootranarWheelDepart {
  0%   { transform: rotate(0deg); animation-timing-function: cubic-bezier(0.55, 0, 0.9, 0.45); }
  100% { transform: rotate(-2160deg); }
}
@keyframes cootranarSuspDepart {
  0%   { transform: translate3d(0, 0, 0) rotate(0deg); }
  18%  { transform: translate3d(0, 1.2px, 0) rotate(1.4deg); }
  40%  { transform: translate3d(0, -0.8px, 0) rotate(0.5deg); }
  70%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
}
@keyframes cootranarHeadDepart {
  0%        { opacity: 0; }
  12%, 100% { opacity: 0.9; }
}
@keyframes cootranarStreakDepart {
  0%, 15% { opacity: 0; transform: translateX(-12%); }
  50%     { opacity: 0.55; }
  100%    { opacity: 0; transform: translateX(45%); }
}
@keyframes cootranarPuffDepart {
  0%   { opacity: 0; transform: translate3d(0, 0, 0) scale(0.45); }
  14%  { opacity: 0.48; transform: translate3d(18px, -4px, 0) scale(1.15); }
  45%, 100% { opacity: 0; transform: translate3d(62px, -14px, 0) scale(1.95); }
}

/* ── Estacionado: respiración del motor, reflejo de luz y resaltados por hover ── */
@keyframes cootranarBusIdle {
  0%, 100% { transform: translate3d(0, 0px, 0); }
  50%      { transform: translate3d(0, -0.85px, 0); }
}
@keyframes cootranarGlossSweep {
  0%        { transform: translateX(-140%); }
  14%, 100% { transform: translateX(560%); }
}
@keyframes cootranarGlossOnce {
  0%   { transform: translateX(-140%); }
  100% { transform: translateX(560%); }
}
@keyframes cootranarWheelNudge {
  0%   { transform: rotate(0deg); }
  100% { transform: rotate(-360deg); }
}

/* Tarjetas de métricas: entran escalonadas cuando el bus frena */
@keyframes cootranarSlotIn {
  0%   { opacity: 0; transform: translate3d(0, 8px, 0); }
  100% { opacity: 1; transform: translate3d(0, 0, 0); }
}

.cootranar-parallax {
  transition: transform 0.6s cubic-bezier(0.22, 0.61, 0.36, 1);
}

@media (prefers-reduced-motion: reduce) {
  .cootranar-bus-drive,
  .cootranar-bus-susp,
  .cootranar-bus-idle,
  .cootranar-bus-shadow,
  .cootranar-wheel-spin,
  .cootranar-brake-light,
  .cootranar-headlight,
  .cootranar-road-streak,
  .cootranar-brake-puff,
  .cootranar-gloss-band,
  .cootranar-slot-in {
    animation: none !important;
  }
  .cootranar-parallax {
    transform: none !important;
    transition: none !important;
  }
}
`;

export const BusCootranarAnimado: React.FC<BusCootranarAnimadoProps> = ({
  triggerKey,
  zoom = 1,
  isDark = false,
  resaltar = null,
  onEstacionado,
  loop = true,
  pausaMs = 6000,
}) => {
  const [menosMovimiento] = useState(prefiereMenosMovimiento);
  const [fase, setFase] = useState<Fase>(menosMovimiento ? 'estacionado' : 'llegada');
  const clavePreviaRef = useRef<string | number | undefined>(undefined);
  const onEstacionadoRef = useRef(onEstacionado);
  const escenarioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    onEstacionadoRef.current = onEstacionado;
  }, [onEstacionado]);

  // Máquina de fases: llegada → estacionado; al cambiar la clave: salida → llegada → estacionado.
  useEffect(() => {
    const esCambio = clavePreviaRef.current !== undefined && clavePreviaRef.current !== triggerKey;
    clavePreviaRef.current = triggerKey;
    const timers: number[] = [];

    if (menosMovimiento) {
      setFase('estacionado');
      onEstacionadoRef.current?.();
      return undefined;
    }

    // Llega y se estaciona; si hay loop, tras la pausa arranca, sale y vuelve a llegar.
    const llegar = (avisar: boolean) => {
      setFase('llegada');
      timers.push(
        window.setTimeout(() => {
          setFase('estacionado');
          if (avisar) onEstacionadoRef.current?.();
          if (loop) {
            timers.push(
              window.setTimeout(() => {
                setFase('salida');
                timers.push(window.setTimeout(() => llegar(false), SALIDA_MS));
              }, pausaMs)
            );
          }
        }, LLEGADA_MS)
      );
    };

    if (esCambio) {
      setFase('salida');
      timers.push(window.setTimeout(() => llegar(true), SALIDA_MS));
    } else {
      llegar(true);
    }

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [triggerKey, menosMovimiento, loop, pausaMs]);

  // Parallax sutil del fondo siguiendo el mouse (variables CSS, sin re-render)
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (menosMovimiento || e.pointerType !== 'mouse') return;
    const el = escenarioRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width - 0.5) * 2;
    const py = ((e.clientY - r.top) / r.height - 0.5) * 2;
    el.style.setProperty('--cb-px', px.toFixed(3));
    el.style.setProperty('--cb-py', py.toFixed(3));
  };
  const handlePointerLeave = () => {
    const el = escenarioRef.current;
    if (!el) return;
    el.style.setProperty('--cb-px', '0');
    el.style.setProperty('--cb-py', '0');
  };

  /** Devuelve la animación según la fase; estacionado → none. */
  const anim = (llegada: string, salida: string): string =>
    fase === 'llegada'
      ? llegada
          .split(',')
          .map((n) => `${n.trim()} ${LLEGADA_MS}ms linear both`)
          .join(', ')
      : fase === 'salida'
        ? salida
            .split(',')
            .map((n) => `${n.trim()} ${SALIDA_MS}ms linear forwards`)
            .join(', ')
        : 'none';

  const estacionado = fase === 'estacionado';

  const animRuedas = estacionado
    ? resaltar === 'ruedas'
      ? 'cootranarWheelNudge 1.6s linear infinite'
      : 'none'
    : anim('cootranarWheelArrive', 'cootranarWheelDepart');

  const tonoColina = isDark ? 'rgba(148, 163, 184, 0.07)' : 'rgba(13, 59, 142, 0.05)';
  const tonoColinaLejana = isDark ? 'rgba(148, 163, 184, 0.045)' : 'rgba(13, 59, 142, 0.03)';

  return (
    <div
      ref={escenarioRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        position: 'relative',
        width: '100%',
        overflow: 'hidden',
        padding: '10px 8px 6px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <style>{KEYFRAMES}</style>

      {/* Fondo con parallax: colinas lejanas (se mueven más) */}
      <svg
        aria-hidden="true"
        className="cootranar-parallax"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          left: '-4%',
          width: '108%',
          bottom: '16%',
          height: '38%',
          pointerEvents: 'none',
          transform: 'translate3d(calc(var(--cb-px, 0) * -10px), calc(var(--cb-py, 0) * -3px), 0)',
        }}
      >
        <path
          d="M0 150 C 140 80, 260 70, 380 110 S 640 60, 780 95 S 1040 50, 1200 100 L1200 200 L0 200 Z"
          fill={tonoColinaLejana}
        />
      </svg>
      {/* Colinas cercanas (se mueven menos) */}
      <svg
        aria-hidden="true"
        className="cootranar-parallax"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          left: '-3%',
          width: '106%',
          bottom: '10%',
          height: '26%',
          pointerEvents: 'none',
          transform: 'translate3d(calc(var(--cb-px, 0) * -5px), calc(var(--cb-py, 0) * -1.5px), 0)',
        }}
      >
        <path
          d="M0 140 C 180 100, 320 120, 470 105 S 760 130, 900 110 S 1100 95, 1200 120 L1200 200 L0 200 Z"
          fill={tonoColina}
        />
      </svg>

      {/* Líneas sutiles de velocidad en el piso al llegar y al arrancar */}
      <div
        aria-hidden="true"
        className="cootranar-road-streak"
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '12%',
          right: '12%',
          height: '2px',
          borderRadius: '999px',
          opacity: 0,
          background: isDark
            ? 'linear-gradient(90deg, transparent, rgba(148,163,184,0.35), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(15,23,42,0.16), transparent)',
          animation: anim('cootranarStreakArrive', 'cootranarStreakDepart'),
          pointerEvents: 'none',
        }}
      />

      {/* Wrapper de zoom */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '720px',
          transform: `scale(${zoom})`,
          transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {/* Capa 1: desplazamiento lateral (llegada / salida) */}
        <div
          className="cootranar-bus-drive"
          style={{
            position: 'relative',
            width: '100%',
            willChange: estacionado ? undefined : 'transform, opacity',
            animation: anim('cootranarBusArrive, cootranarBusFadeIn', 'cootranarBusDepart, cootranarBusFadeOut'),
          }}
        >
          {/* Sombra de contacto en el piso: acompaña al bus y se comprime al frenar */}
          <div
            aria-hidden="true"
            className="cootranar-bus-shadow"
            style={{
              position: 'absolute',
              left: '5%',
              right: '3%',
              bottom: '3.5%',
              height: '8%',
              borderRadius: '50%',
              background: isDark
                ? 'radial-gradient(ellipse at center, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.22) 45%, transparent 72%)'
                : 'radial-gradient(ellipse at center, rgba(15,23,42,0.22) 0%, rgba(15,23,42,0.08) 45%, transparent 72%)',
              pointerEvents: 'none',
              animation: anim('cootranarShadowArrive', 'cootranarBusFadeOut'),
            }}
          />

          {/* Capa 2: respiración sutil del motor (solo estacionado) */}
          <div
            className="cootranar-bus-idle"
            style={{
              position: 'relative',
              width: '100%',
              animation: estacionado ? 'cootranarBusIdle 3.2s ease-in-out infinite' : 'none',
            }}
          >
            {/* Capa 3: suspensión y cabeceo de frenado/arranque (aspect-ratio exacto 1272/460 para iOS/Safari) */}
            <div
              className="cootranar-bus-susp"
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '1272 / 460',
                transformOrigin: '48% 82%',
                animation: anim('cootranarSuspArrive', 'cootranarSuspDepart'),
              }}
            >
              {/* Haz de farola delantera: al moverse, o al resaltar "faros" */}
              <div
                aria-hidden="true"
                className="cootranar-headlight"
                style={{
                  position: 'absolute',
                  left: '-9%',
                  top: '56%',
                  width: '14%',
                  height: '20%',
                  background: isDark
                    ? 'radial-gradient(ellipse at right center, rgba(254, 240, 138, 0.72) 0%, rgba(253, 224, 71, 0.22) 48%, transparent 78%)'
                    : 'radial-gradient(ellipse at right center, rgba(253, 224, 71, 0.45) 0%, rgba(254, 240, 138, 0.14) 50%, transparent 78%)',
                  filter: 'blur(3px)',
                  pointerEvents: 'none',
                  opacity: estacionado && resaltar === 'faros' ? 0.95 : 0,
                  transition: 'opacity 0.35s ease',
                  animation: anim('cootranarHeadArrive', 'cootranarHeadDepart'),
                }}
              />

              {/* Imagen principal del bus Cootranar 5775 */}
              <img
                src={busCootranarSide}
                alt="Bus Cootranar Aerocondor 5775"
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  objectFit: 'contain',
                  filter:
                    resaltar === 'silueta'
                      ? isDark
                        ? 'drop-shadow(0 0 7px rgba(167, 139, 250, 0.75))'
                        : 'drop-shadow(0 0 6px rgba(124, 58, 237, 0.5))'
                      : 'drop-shadow(0 0 0 rgba(124, 58, 237, 0))',
                  transition: 'filter 0.3s ease',
                }}
              />

              {/* Reflejo de luz que recorre carrocería y ventanas (recortado a la silueta del bus) */}
              {estacionado && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                    WebkitMaskImage: `url(${busCootranarSide})`,
                    maskImage: `url(${busCootranarSide})`,
                    WebkitMaskSize: '100% 100%',
                    maskSize: '100% 100%',
                    WebkitMaskRepeat: 'no-repeat',
                    maskRepeat: 'no-repeat',
                  }}
                >
                  <div
                    key={resaltar === 'brillo' ? 'brillo-hover' : 'brillo-ciclo'}
                    className="cootranar-gloss-band"
                    style={{
                      position: 'absolute',
                      top: '-10%',
                      bottom: '-10%',
                      left: 0,
                      width: '22%',
                      background: `linear-gradient(105deg, transparent 20%, rgba(255,255,255,${isDark ? 0.32 : 0.5}) 50%, transparent 80%)`,
                      transform: 'translateX(-140%)',
                      animation:
                        resaltar === 'brillo'
                          ? 'cootranarGlossOnce 1.1s cubic-bezier(0.4, 0, 0.2, 1) both'
                          : `cootranarGlossSweep ${BRILLO_CICLO} cubic-bezier(0.4, 0, 0.2, 1) 1.2s infinite`,
                    }}
                  />
                </div>
              )}

              {/* Rin delantero (recorte circular centrado en 307, 381.5) */}
              <img
                src={wheelFront}
                alt=""
                aria-hidden="true"
                className="cootranar-wheel-spin"
                style={{
                  position: 'absolute',
                  left: '21.5409%',
                  top: '75.7609%',
                  width: '5.1887%',
                  height: '14.3478%',
                  display: 'block',
                  transformOrigin: '50% 50%',
                  pointerEvents: 'none',
                  animation: animRuedas,
                }}
              />

              {/* Rin trasero (recorte circular centrado en 951, 381.5) */}
              <img
                src={wheelRear}
                alt=""
                aria-hidden="true"
                className="cootranar-wheel-spin"
                style={{
                  position: 'absolute',
                  left: '72.2484%',
                  top: '75.9783%',
                  width: '5.0314%',
                  height: '13.913%',
                  display: 'block',
                  transformOrigin: '50% 50%',
                  pointerEvents: 'none',
                  animation: animRuedas,
                }}
              />

              {/* Luz roja de freno trasero: se enciende solo al frenar */}
              <div
                aria-hidden="true"
                className="cootranar-brake-light"
                style={{
                  position: 'absolute',
                  right: '1.1%',
                  top: '57%',
                  width: '2.8%',
                  height: '14%',
                  borderRadius: '999px',
                  background:
                    'radial-gradient(circle, rgba(254,202,202,0.95) 0%, rgba(239,68,68,0.95) 45%, rgba(220,38,38,0) 80%)',
                  boxShadow: '0 0 18px 6px rgba(239, 68, 68, 0.7)',
                  pointerEvents: 'none',
                  opacity: 0,
                  animation: fase === 'llegada' ? `cootranarBrakeArrive ${LLEGADA_MS}ms linear both` : 'none',
                }}
              />

              {/* Nube de freno de aire al detenerse y bocanada al arrancar */}
              <div
                aria-hidden="true"
                className="cootranar-brake-puff"
                style={{
                  position: 'absolute',
                  left: '78%',
                  top: '83%',
                  width: '26px',
                  height: '12px',
                  borderRadius: '999px',
                  background: isDark
                    ? 'radial-gradient(circle, rgba(226,232,240,0.45) 0%, transparent 72%)'
                    : 'radial-gradient(circle, rgba(148,163,184,0.45) 0%, transparent 72%)',
                  filter: 'blur(3px)',
                  pointerEvents: 'none',
                  opacity: 0,
                  animation: anim('cootranarPuffArrive', 'cootranarPuffDepart'),
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
