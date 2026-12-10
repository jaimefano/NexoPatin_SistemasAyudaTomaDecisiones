import React, { useEffect, useRef, useState } from 'react'

// Efectos compartidos de la aplicación. Con "reducir movimiento" activado no hay animaciones y se ve el estado final.
export const sinMov = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const nf = new Intl.NumberFormat('es-ES')

// true cuando el elemento entra en pantalla (una sola vez)
export function useEnVista(umbral = 0.2) {
  const ref = useRef(null)
  const [v, setV] = useState(false)
  useEffect(() => {
    if (sinMov() || typeof IntersectionObserver === 'undefined') { setV(true); return }
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setV(true); o.disconnect() } }, { threshold: umbral })
    if (ref.current) o.observe(ref.current)
    return () => o.disconnect()
  }, [umbral])
  return [ref, v]
}

// Bloque que entra desde abajo al montarse, con un retraso escalonado (i = posición)
export function Entra({ i = 0, className = '', children, ...p }) {
  const [on, setOn] = useState(sinMov())
  useEffect(() => { if (sinMov()) return; const id = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))); return () => cancelAnimationFrame(id) }, [])
  return (
    <div className={`transition-[opacity,transform] duration-700 ease-out ${className}`} style={{ opacity: on ? 1 : 0, transform: on ? 'none' : 'translateY(22px)', transitionDelay: `${i * 90}ms` }} {...p}>{children}</div>
  )
}

// Número que cuenta desde 0 al hacerse visible y, cuando el dato cambia, se anima desde el valor anterior con un breve destello
export function NumeroVivo({ valor, dur = 1300 }) {
  const [ref, vis] = useEnVista(0.2)
  const [v, setV] = useState(sinMov() ? valor : 0)
  const [flash, setFlash] = useState(false)
  const previo = useRef(sinMov() ? valor : 0)
  useEffect(() => {
    if (!vis) return
    if (sinMov()) { setV(valor); previo.current = valor; return }
    const de = previo.current, primero = de === 0
    if (de === valor) { setV(valor); return }
    if (!primero) { setFlash(true); setTimeout(() => setFlash(false), 900) }
    let id
    const t0 = performance.now(), d = primero ? dur : 700
    const f = (n) => {
      const k = Math.min(1, (n - t0) / d)
      setV(Math.round(de + (valor - de) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) id = requestAnimationFrame(f)
    }
    id = requestAnimationFrame(f)
    previo.current = valor
    return () => cancelAnimationFrame(id)
  }, [vis, valor, dur])
  return <span ref={ref} className={`rounded-md px-0.5 transition-colors duration-700 ${flash ? 'bg-surface-2' : ''}`}>{nf.format(v)}</span>
}

// Bloque gris que late mientras llegan los datos
export const Esqueleto = ({ className = '' }) => <div aria-hidden="true" className={`animate-pulse rounded-2xl bg-surface-2 ${className}`} />
