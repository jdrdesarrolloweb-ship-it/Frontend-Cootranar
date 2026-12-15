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

const CYCLE_DURATION = '10.5s';

const KEYFRAMES = `
/* Ciclo completo 10.5s: entra (0-21%) -> estacionado (21-74%) -> acelera y sale (74-94%) -> reinicia (94-100%) */
@keyframes cootranarBusDriveCycle {
  0%     { transform: translate3d(112%, 0, 0); opacity: 0; }
  2%     { opacity: 1; }
  17.5%  { transform: translate3d(-1.35%, 0, 0); opacity: 1; }
  19.5%  { transform: translate3d(0.32%, 0, 0); opacity: 1; }
  21%    { transform: translate3d(0%, 0, 0); opacity: 1; }
  74%    { transform: translate3d(0%, 0, 0); opacity: 1; }
  77.5%  { transform: translate3d(-2.8%, 0, 0); opacity: 1; }
  82%    { transform: translate3d(-16%, 0, 0); opacity: 1; }
  88%    { transform: translate3d(-56%, 0, 0); opacity: 1; }
  93.5%  { transform: translate3d(-116%, 0, 0); opacity: 0.25; }
  94.5%  { transform: translate3d(-118%, 0, 0); opacity: 0; }
  95.5%  { transform: translate3d(112%, 0, 0); opacity: 0; }
  100%   { transform: translate3d(112%, 0, 0); opacity: 0; }
}

@keyframes cootranarBusSuspensionCycle {
  0%     { transform: translate3d(0, 0px, 0) rotate(0.2deg); }
  4%     { transform: translate3d(0, -2.2px, 0) rotate(-0.22deg); }
  8%     { transform: translate3d(0, 1.2px, 0) rotate(0.26deg); }
  12%    { transform: translate3d(0, -1.6px, 0) rotate(-0.18deg); }
  15%    { transform: translate3d(0, 1.8px, 0) rotate(-1.05deg); }
  17.5%  { transform: translate3d(0, 3.4px, 0) rotate(-1.95deg); }
  19.2%  { transform: translate3d(0, -1.8px, 0) rotate(0.85deg); }
  20.5%  { transform: translate3d(0, 0.45px, 0) rotate(-0.2deg); }
  22%    { transform: translate3d(0, 0px, 0) rotate(0deg); }
  73.5%  { transform: translate3d(0, 0px, 0) rotate(0deg); }
  /* Arranque: la trompa se levanta ligeramente por el torque al acelerar */
  76.5%  { transform: translate3d(0, 1.5px, 0) rotate(1.55deg); }
  80%    { transform: translate3d(0, -1.2px, 0) rotate(0.95deg); }
  84%    { transform: translate3d(0, 1.1px, 0) rotate(0.35deg); }
  88%    { transform: translate3d(0, -1.6px, 0) rotate(-0.15deg); }
  92%    { transform: translate3d(0, 0.8px, 0) rotate(0.2deg); }
  95%, 100% { transform: translate3d(0, 0px, 0) rotate(0deg); }
}

@keyframes cootranarBusIdle {
  0%, 100% { transform: translate3d(0, 0px, 0); }
  50%      { transform: translate3d(0, -0.85px, 0); }
}

@keyframes cootranarWheelSpinCycle {
  0%     { transform: rotate(0deg); }
  17.5%  { transform: rotate(-1088deg); }
  19.5%  { transform: rotate(-1077deg); }
  21%    { transform: rotate(-1080deg); }
  74%    { transform: rotate(-1080deg); }
  77.5%  { transform: rotate(-1145deg); }
  82%    { transform: rotate(-1420deg); }
  88%    { transform: rotate(-1980deg); }
  94%    { transform: rotate(-2520deg); }
  95.5%  { transform: rotate(0deg); }
  100%   { transform: rotate(0deg); }
}

@keyframes cootranarBrakeLightCycle {
  0%, 12%   { opacity: 0; transform: scale(0.7); }
  14.5%     { opacity: 1; transform: scale(1.15); }
  19.5%     { opacity: 0.95; transform: scale(1.05); }
  22.5%     { opacity: 0; transform: scale(0.8); }
  70%, 100% { opacity: 0; transform: scale(0.7); }
}

@keyframes cootranarHeadlightCycle {
  0%      { opacity: 0.88; }
  18%     { opacity: 0.92; }
  22%     { opacity: 0.14; }
  71%     { opacity: 0.14; }
  74.5%   { opacity: 0.96; }
  93%     { opacity: 0.92; }
  95%, 100% { opacity: 0; }
}

@keyframes cootranarRoadStreakCycle {
  0%      { opacity: 0; transform: translateX(-10%); }
  4%      { opacity: 0.65; }
  17%     { opacity: 0.35; transform: translateX(35%); }
  21%     { opacity: 0; transform: translateX(52%); }
  74%     { opacity: 0; transform: translateX(-12%); }
  79%     { opacity: 0.6; }
  90%     { opacity: 0.55; transform: translateX(38%); }
  95%, 100% { opacity: 0; transform: translateX(58%); }
}

@keyframes cootranarBrakePuffCycle {
  0%, 13%   { opacity: 0; transform: translate3d(0, 0, 0) scale(0.4); }
  16%       { opacity: 0.42; transform: translate3d(14px, -3px, 0) scale(1); }
  22%       { opacity: 0; transform: translate3d(44px, -11px, 0) scale(1.7); }
  73.5%     { opacity: 0; transform: translate3d(0, 0, 0) scale(0.45); }
  77%       { opacity: 0.48; transform: translate3d(18px, -4px, 0) scale(1.15); }
  84%       { opacity: 0; transform: translate3d(62px, -14px, 0) scale(1.95); }
  100%      { opacity: 0; transform: translate3d(0, 0, 0) scale(0.4); }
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

      {/* Líneas sutiles de velocidad en el piso al llegar y al acelerar */}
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
          animation: `cootranarRoadStreakCycle ${CYCLE_DURATION} linear infinite`,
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
        {/* Capa 1: Desplazamiento lateral (llega, frena, pausa, acelera, se va y repite) */}
        <div
          key={`drive-${triggerKey}`}
          className="cootranar-bus-drive"
          style={{
            position: 'relative',
            width: '100%',
            willChange: 'transform, opacity',
            animation: `cootranarBusDriveCycle ${CYCLE_DURATION} linear infinite`,
          }}
        >
          {/* Capa 2: Respiración sutil del motor */}
          <div
            className="cootranar-bus-idle"
            style={{
              position: 'relative',
              width: '100%',
              animation: 'cootranarBusIdle 3.2s ease-in-out infinite',
            }}
          >
            {/* Capa 3: Suspensión neumática + cabeceo de frenado y arranque (aspect-ratio exacto 1272/460 para iOS/Safari) */}
            <div
              className="cootranar-bus-susp"
              style={{
                position: 'relative',
                width: '100%',
                aspectRatio: '1272 / 460',
                transformOrigin: '48% 82%',
                willChange: 'transform',
                animation: `cootranarBusSuspensionCycle ${CYCLE_DURATION} linear infinite`,
              }}
            >
              {/* Haz suave de farola delantera al avanzar y antes de arrancar */}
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
                  animation: `cootranarHeadlightCycle ${CYCLE_DURATION} linear infinite`,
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
                  animation: `cootranarWheelSpinCycle ${CYCLE_DURATION} linear infinite`,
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
                  animation: `cootranarWheelSpinCycle ${CYCLE_DURATION} linear infinite`,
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
                  animation: `cootranarBrakeLightCycle ${CYCLE_DURATION} linear infinite`,
                }}
              />

              {/* Sutil nube de freno de aire al detenerse y bocanada de arranque al acelerar */}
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
                  animation: `cootranarBrakePuffCycle ${CYCLE_DURATION} linear infinite`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
