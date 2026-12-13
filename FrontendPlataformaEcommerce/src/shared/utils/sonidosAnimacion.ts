/**
 * Sintetizador cinematográfico liviano con Web Audio API (0 KB de archivos externos)
 * para las animaciones de marca de Cootranar (SplashScreen y LogoutScreen).
 *
 * Respeta:
 *  - Preferencia de silencio del usuario (localStorage: cootranar_sonido_animacion)
 *  - Política de autoplay de los navegadores (no lanza errores si el contexto está suspendido)
 */

const STORAGE_KEY = 'cootranar_sonido_animacion';

let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let listenersRegistrados = false;

function crearContexto(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return ctx;
}

function getAudioContext(): AudioContext | null {
  if (estaSilenciado()) return null;
  const c = crearContexto();
  if (!c) return null;
  if (c.state === 'suspended') {
    c.resume().catch(() => {});
  }
  return c;
}

/** Registra listeners pasivos para desbloquear el AudioContext al primer gesto del usuario. */
export function registrarDesbloqueoGlobal(): void {
  if (typeof window === 'undefined' || listenersRegistrados) return;
  listenersRegistrados = true;

  const intentar = () => {
    if (estaSilenciado()) return;
    const c = crearContexto();
    if (c && c.state === 'suspended') {
      c.resume().catch(() => {});
    }
    if (c && c.state === 'running') {
      window.removeEventListener('pointerdown', intentar, true);
      window.removeEventListener('keydown', intentar, true);
      window.removeEventListener('touchstart', intentar, true);
    }
  };

  window.addEventListener('pointerdown', intentar, true);
  window.addEventListener('keydown', intentar, true);
  window.addEventListener('touchstart', intentar, true);
}

/** Buffer de ruido rosa normalizado (pico ~0.85) para viento y aleteo naturales y audibles. */
function getNoiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === c.sampleRate) return noiseBuffer;
  const length = c.sampleRate * 3;
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);

  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  let maxAbs = 0.001;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    const sample = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    data[i] = sample;
    const abs = Math.abs(sample);
    if (abs > maxAbs) maxAbs = abs;
  }

  // Normalizar a 0.85 para que los filtros bandpass no dejen el sonido inaudible
  const scale = 0.85 / maxAbs;
  for (let i = 0; i < length; i++) {
    data[i] *= scale;
  }

  noiseBuffer = buffer;
  return buffer;
}

export function estaSilenciado(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'off';
  } catch {
    return false;
  }
}

export function setSilenciado(silenciar: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, silenciar ? 'off' : 'on');
  } catch {
    // ignore storage errors
  }
  if (!silenciar) {
    desbloquearAudio();
  }
}

/**
 * Intenta despertar el AudioContext (devuelve true si quedó activo).
 * Nota: en Chrome/Edge, `ctx.resume()` fuera de un gesto del usuario queda pendiente
 * indefinidamente en lugar de rechazar, por eso se limita con un timeout corto.
 */
export async function desbloquearAudio(): Promise<boolean> {
  if (estaSilenciado()) return false;
  registrarDesbloqueoGlobal();
  const c = crearContexto();
  if (!c) return false;
  if (c.state === 'suspended') {
    try {
      await Promise.race([
        c.resume(),
        new Promise<void>((resolve) => setTimeout(resolve, 120)),
      ]);
    } catch {
      return false;
    }
  }
  return c.state === 'running';
}

export function audioEstaActivo(): boolean {
  return !estaSilenciado() && !!ctx && ctx.state === 'running';
}

/**
 * Sonido de viento / planeo continuo mientras el cóndor vuela.
 * Combina ruido rosa normalizado con barrido bandpass + un suave silbido aéreo armónico.
 */
export function whooshVuelo(
  duracion = 1.1,
  { pitchInicio = 280, pitchFin = 780, volumen = 0.28 } = {}
): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;

  // Capa 1: viento pasando por las alas (ruido rosa filtrado)
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  src.loop = true;

  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.15, now);
  filter.frequency.setValueAtTime(pitchInicio, now);
  filter.frequency.exponentialRampToValueAtTime(pitchFin, now + duracion * 0.5);
  filter.frequency.exponentialRampToValueAtTime(Math.max(160, pitchInicio * 0.75), now + duracion);

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volumen, now + Math.min(0.18, duracion * 0.28));
  gain.gain.setValueAtTime(volumen * 0.88, now + duracion * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duracion);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(now);
  src.stop(now + duracion + 0.06);

  // Capa 2: brisa tonal muy sutil que acompaña la altura del vuelo
  const air = c.createOscillator();
  air.type = 'sine';
  air.frequency.setValueAtTime(Math.max(180, pitchInicio * 0.65), now);
  air.frequency.exponentialRampToValueAtTime(Math.max(220, pitchFin * 0.55), now + duracion * 0.55);
  air.frequency.exponentialRampToValueAtTime(Math.max(150, pitchInicio * 0.55), now + duracion);

  const airGain = c.createGain();
  airGain.gain.setValueAtTime(0.0001, now);
  airGain.gain.linearRampToValueAtTime(volumen * 0.09, now + duracion * 0.3);
  airGain.gain.exponentialRampToValueAtTime(0.0001, now + duracion);

  air.connect(airGain);
  airGain.connect(c.destination);
  air.start(now);
  air.stop(now + duracion + 0.06);
}

/**
 * Aleteo individual del cóndor: golpe suave de desplazamiento de aire + ráfaga de plumas.
 */
export function aleteoCondor({ volumen = 0.26, pitch = 1 } = {}): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;

  // Empuje grave del ala contra el aire
  const thump = c.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(105 * pitch, now);
  thump.frequency.exponentialRampToValueAtTime(42 * pitch, now + 0.16);

  const thumpGain = c.createGain();
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.linearRampToValueAtTime(volumen * 0.48, now + 0.025);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);

  thump.connect(thumpGain);
  thumpGain.connect(c.destination);
  thump.start(now);
  thump.stop(now + 0.22);

  // Ráfaga de aire en las plumas
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c);
  src.loop = true;

  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.setValueAtTime(1.1, now);
  filter.frequency.setValueAtTime(260 * pitch, now);
  filter.frequency.exponentialRampToValueAtTime(620 * pitch, now + 0.09);
  filter.frequency.exponentialRampToValueAtTime(190 * pitch, now + 0.24);

  const nGain = c.createGain();
  nGain.gain.setValueAtTime(0.0001, now);
  nGain.gain.linearRampToValueAtTime(volumen, now + 0.04);
  nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

  src.connect(filter);
  filter.connect(nGain);
  nGain.connect(c.destination);
  src.start(now, Math.random() * 1.5);
  src.stop(now + 0.28);
}

/** Destello cristalino (arpegio suave) al revelar y brillar las letras "Cootranar". */
export function destelloLogo(): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  const notas = [587.33, 739.99, 880.0, 1174.66]; // D5, F#5, A5, D6

  notas.forEach((freq, i) => {
    const t0 = now + i * 0.065;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.055 - i * 0.006, t0 + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.65);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.7);
  });
}

/** Acorde cálido de aterrizaje de marca (sub suave + acorde mayor 9). */
export function aterrizajeAcorde(): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;

  const sub = c.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(110, now);
  sub.frequency.exponentialRampToValueAtTime(55, now + 0.28);
  const subGain = c.createGain();
  subGain.gain.setValueAtTime(0.0001, now);
  subGain.gain.linearRampToValueAtTime(0.13, now + 0.02);
  subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  sub.connect(subGain);
  subGain.connect(c.destination);
  sub.start(now);
  sub.stop(now + 0.4);

  // Acorde cálido Dmaj9 (D4, A4, E5, F#5)
  const acorde = [293.66, 440.0, 659.25, 739.99];
  acorde.forEach((freq, i) => {
    const osc = c.createOscillator();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 1.2);
  });
}

/** Estampado táctil + brillo dorado para el sello "SESIÓN PROTEGIDA" en LogoutScreen. */
export function selloProtegido(): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;

  const thud = c.createOscillator();
  thud.type = 'sine';
  thud.frequency.setValueAtTime(150, now);
  thud.frequency.exponentialRampToValueAtTime(48, now + 0.14);
  const thudGain = c.createGain();
  thudGain.gain.setValueAtTime(0.0001, now);
  thudGain.gain.linearRampToValueAtTime(0.16, now + 0.01);
  thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  thud.connect(thudGain);
  thudGain.connect(c.destination);
  thud.start(now);
  thud.stop(now + 0.2);

  [523.25, 783.99].forEach((freq, i) => {
    const t0 = now + 0.04 + i * 0.07;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.055, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.5);
  });
}

/** Cadencia cálida de despedida para el planeo final al atardecer. */
export function despedidaCalida(): void {
  const c = getAudioContext();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  const notas = [440.0, 369.99, 293.66]; // A4 → F#4 → D4

  notas.forEach((freq, i) => {
    const t0 = now + i * 0.18;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t0);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(0.048, t0 + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + 0.95);
  });
}

if (typeof window !== 'undefined') {
  registrarDesbloqueoGlobal();
}
