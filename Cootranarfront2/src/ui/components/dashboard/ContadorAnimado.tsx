import { useEffect, useRef, useState } from 'react';

interface ContadorAnimadoProps {
  valor: number;
  formato: (n: number) => string;
  /** Cada vez que cambia, el contador vuelve a contar desde 0. */
  reinicio?: string | number;
  duracionMs?: number;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Número que cuenta hasta su valor (respeta prefers-reduced-motion). */
export const ContadorAnimado = ({ valor, formato, reinicio, duracionMs = 900 }: ContadorAnimadoProps) => {
  const [mostrado, setMostrado] = useState<number>(0);
  const mostradoRef = useRef(0);
  const reinicioPrevioRef = useRef(reinicio);

  useEffect(() => {
    const reducir =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const destino = Number.isFinite(valor) ? valor : 0;

    if (reducir) {
      mostradoRef.current = destino;
      setMostrado(destino);
      return undefined;
    }

    const reinicia = reinicioPrevioRef.current !== reinicio;
    reinicioPrevioRef.current = reinicio;
    const desde = reinicia ? 0 : mostradoRef.current;
    const inicio = performance.now();
    let raf = 0;

    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracionMs);
      const actual = desde + (destino - desde) * easeOutCubic(t);
      mostradoRef.current = actual;
      setMostrado(actual);
      if (t < 1) raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [valor, reinicio, duracionMs]);

  return <>{formato(Math.round(mostrado))}</>;
};
