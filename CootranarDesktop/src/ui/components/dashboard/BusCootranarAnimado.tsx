import React from 'react';
import busCootranarSide from '../../../assets/bus-cootranar-side.png';
import wheelFront from '../../../assets/bus-wheel-front.png';
import wheelRear from '../../../assets/bus-wheel-rear.png';

interface BusCootranarAnimadoProps {
  /** Cambiar esta clave vuelve a disparar la llegada y frenado del bus. */
  triggerKey: string | number;
  zoom?: number;
  isDark?: boolean;
}

const KEYFRAMES = `
@keyframes cootranarBusDriveIn {
  0%   { transform: translate3d(108%, 0, 0); opacity: 0.25; }
  8%   { opacity: 1; }
  82%  { transform: translate3d(-1.35%, 0, 0); }
  92%  { transform: translate3d(0.32%, 0, 0); }
  100% { transform: translate3d(0%, 0, 0); opacity: 1; }
}

@keyframes cootranarBusSuspension {
  0%   { transform: translate3d(0, 0px, 0) rotate(0.2deg); }
  14%  { transform: translate3d(0, -2.4px, 0) rotate(-0.25deg); }
  28%  { transform: translate3d(0, 1.3px, 0) rotate(0.3deg); }
  42%  { transform: translate3d(0, -2.0px, 0) rotate(-0.2deg); }
  56%  { transform: translate3d(0, 1.0px, 0) rotate(0.18deg); }
  68%  { transform: translate3d(0, 1.8px, 0) rotate(-1.05deg); }
  81%  { transform: translate3d(0, 3.4px, 0) rotate(-1.95deg); }
  89%  { transform: translate3d(0, -1.8px, 0) rotate(0.85deg); }
  95%  { transform: translate3d(0, 0.5px, 0) rotate(-0.22deg); }
  100% { transform: translate3d(0, 0px, 0) rotate(0deg); }
}

@keyframes cootranarBusIdle {
  0%, 100% { transform: translate3d(0, 0px, 0); }
  50%      { transform: translate3d(0, -0.9px, 0); }
}

@keyframes cootranarWheelSpin {
  0%   { transform: rotate(0deg); }
  82%  { transform: rotate(-1088deg); }
  92%  { transform: rotate(-1077deg); }
  100% { transform: rotate(-1080deg); }
}

@keyframes cootranarBrakeLight {
  0%, 56% { opacity: 0; transform: scale(0.7); }
  64%     { opacity: 1; transform: scale(1.15); }
  86%     { opacity: 0.95; transform: scale(1.05); }
  100%    { opacity: 0; transform: scale(0.8); }
}

@keyframes cootranarHeadlight {
  0%      { opacity: 0.85; }
  78%     { opacity: 0.9; }
  95%     { opacity: 0.35; }
  100%    { opacity: 0.12; }
}

@keyframes cootranarRoadStreak {
  0%   { opacity: 0; transform: translateX(-10%); }
  15%  { opacity: 0.65; }
  75%  { opacity: 0.4; transform: translateX(35%); }
  100% { opacity: 0; transform: translateX(55%); }
}

@keyframes cootranarBrakePuff {
  0%, 62% { opacity: 0; transform: translate3d(0, 0, 0) scale(0.4); }
  72%     { opacity: 0.42; transform: translate3d(14px, -3px, 0) scale(1); }
  100%    { opacity: 0; transform: translate3d(44px, -11px, 0) scale(1.7); }
}

@media (prefers-reduced-motion: reduce) {
  .cootranar-bus-drive,
  .cootranar-bus-susp,
  .cootranar-bus-idle,
  .cootranar-wheel-spin,
  .cootranar-brake-light,
  .cootranar-headlight,
  .cootranar-road-streak,
  .cootranar-brake-puff {
    animation: none !important;
  }
}
`;

export const BusCootranarAnimado: React.FC<BusCootranarAnimadoProps> = ({
  triggerKey,
  zoom = 1,
  isDark = false,
}) => {
  return (
    <div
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

      {/* Líneas sutiles de velocidad en el piso mientras el bus rueda */}
      <div
        key={`road-${triggerKey}`}
        aria-hidden="true"
        className="cootranar-road-streak"
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '12%',
          right: '12%',
          height: '2px',
          borderRadius: '999px',
          background: isDark
            ? 'linear-gradient(90deg, transparent, rgba(148,163,184,0.35), transparent)'
            : 'linear-gradient(90deg, transparent, rgba(15,23,42,0.16), transparent)',
          animation: 'cootranarRoadStreak 1.9s cubic-bezier(0.2, 0.85, 0.3, 1) forwards',
          pointerEvents: 'none',
        }}
      />

      {/* Wrapper de zoom */}
      <div
        style={{
          width: '100%',
          maxWidth: '720px',
          transform: `scale(${zoom})`,
          transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
        }}
      >
        {/* Capa 1: Desplazamiento lateral de llegada y frenado */}
        <div
          key={`drive-${triggerKey}`}
          className="cootranar-bus-drive"
          style={{
            position: 'relative',
            width: '100%',
            willChange: 'transform',
            animation: 'cootranarBusDriveIn 2.15s cubic-bezier(0.16, 0.88, 0.26, 1) forwards',
          }}
        >
          {/* Capa 2: Respiración sutil del motor una vez estacionado */}
          <div
            className="cootranar-bus-idle"
            style={{
              position: 'relative',
              width: '100%',
              animation: 'cootranarBusIdle 3.2s ease-in-out 2.2s infinite',
            }}
          >
            {/* Capa 3: Suspensión neumática + cabeceo de frenado (aspect-ratio exacto 1272/460 para iOS/Safari) */}
            <div
              className="cootranar-bus-susp"
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '1272 / 460',
                transformOrigin: '48% 82%',
                willChange: 'transform',
                animation: 'cootranarBusSuspension 2.15s ease-out forwards',
              }}
            >
              {/* Haz suave de farola delantera al avanzar */}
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
                  animation: 'cootranarHeadlight 2.15s ease-out forwards',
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
                  filter: isDark
                    ? 'drop-shadow(0 18px 28px rgba(0,0,0,0.65))'
                    : 'drop-shadow(0 14px 20px rgba(15,23,42,0.12))',
                }}
              />

              {/* Rin delantero girando (coordenadas top-left exactas sin translate, 100% compatible con iOS Safari) */}
              <img
                src={wheelFront}
                alt=""
                aria-hidden="true"
                className="cootranar-wheel-spin"
                style={{
                  position: 'absolute',
                  left: '21.539%',
                  top: '76.413%',
                  width: '5.346%',
                  height: '14.783%',
                  display: 'block',
                  transformOrigin: '50% 50%',
                  pointerEvents: 'none',
                  willChange: 'transform',
                  animation: 'cootranarWheelSpin 2.15s cubic-bezier(0.16, 0.88, 0.26, 1) forwards',
                }}
              />

              {/* Rin trasero girando (coordenadas top-left exactas sin translate, 100% compatible con iOS Safari) */}
              <img
                src={wheelRear}
                alt=""
                aria-hidden="true"
                className="cootranar-wheel-spin"
                style={{
                  position: 'absolute',
                  left: '72.171%',
                  top: '75.748%',
                  width: '5.189%',
                  height: '14.348%',
                  display: 'block',
                  transformOrigin: '50% 50%',
                  pointerEvents: 'none',
                  willChange: 'transform',
                  animation: 'cootranarWheelSpin 2.15s cubic-bezier(0.16, 0.88, 0.26, 1) forwards',
                }}
              />

              {/* Luz roja de freno trasero que se enciende justo al frenar */}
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
                  background: 'radial-gradient(circle, rgba(254,202,202,0.95) 0%, rgba(239,68,68,0.95) 45%, rgba(220,38,38,0) 80%)',
                  boxShadow: '0 0 18px 6px rgba(239, 68, 68, 0.7)',
                  pointerEvents: 'none',
                  animation: 'cootranarBrakeLight 2.15s ease-out forwards',
                }}
              />

              {/* Sutil nube de freno de aire junto al eje trasero */}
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
                  animation: 'cootranarBrakePuff 2.15s ease-out forwards',
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
