import React from 'react'
import { Logo } from './components/ui.jsx'

// Portada del SATD: presenta el proyecto y lleva al paso 1 (Opciones).
// Sin barra lateral. Los datos citados son los del caso (Lyft, Chicago, oct–dic 2025) y las constantes del simulador.

const PASOS = [
  ['Seleccionar', 'El sistema genera muchos planes completos para la noche. Filtras por el rango de cada indicador y marcas hasta tres.'],
  ['Comparar', 'Los planes elegidos, lado a lado y frente a no hacer nada: escenario esperado y peor escenario, por día y por zona.'],
  ['Decidir', 'Eliges uno, ves la hoja de ruta de cada camión y lo confirmas.'],
]

// Patinete de perfil (suelo en y = 0), para reutilizar con <use>
const PATINETE = (
  <g id="patinete">
    <circle cx="-30" cy="-9" r="9" vectorEffect="non-scaling-stroke" />
    <circle cx="40" cy="-9" r="9" vectorEffect="non-scaling-stroke" />
    <path d="M-30 -14 H30 L40 -9" vectorEffect="non-scaling-stroke" />
    <path d="M40 -9 L32 -82" vectorEffect="non-scaling-stroke" />
    <path d="M24 -82 H42" vectorEffect="non-scaling-stroke" />
  </g>
)

// --- Animación de carga ---
// Un operario sube los patinetes por la rampa y los deja uno a uno dentro de la caja. Con los tres dentro cierra,
// se sube a la cabina y el camión arranca hacia la derecha; después llega otro desde la izquierda y vuelve a empezar.
const HUECOS = [570, 446, 322]                       // posiciones dentro de la caja (se llenan del fondo hacia la puerta)
const S0 = 60, SUELTA = 200, CABINA = 690            // dónde aparece cada patinete, dónde lo suelta el operario y puerta de la cabina
const EMPUJE = 2600, RUEDA = 900, VUELTA = 1500, VIAJE = EMPUJE + RUEDA + VUELTA
const BAJA = 700, CAMINA = 2200, SUBE = 450, ARRANCA = 2300, LLEGA = 2300, ABRE = 500, VUELVE = 2200
const F_CARGA = 2 * VIAJE + EMPUJE + RUEDA          // el tercer patinete ya está dentro
const F_BAJA = F_CARGA + BAJA, F_CAMINA = F_BAJA + CAMINA, F_SUBE = F_CAMINA + SUBE
const F_ARRANCA = F_SUBE + ARRANCA, F_LLEGA = F_ARRANCA + LLEGA, CICLO = F_LLEGA + VUELVE
const SALIDA = 1100, ENTRADA = 420                   // al irse sale por el borde derecho de la pantalla; el nuevo entra desde la izquierda apareciendo
const sueloY = (x) => (x < 118 ? 458 : x < 260 ? 458 - ((x - 118) * 58) / 142 : 400)
const giro = (x) => (x < 112 ? 0 : x < 126 ? (-22.3 * (x - 112)) / 14 : x < 252 ? -22.3 : x < 266 ? -22.3 * (1 - (x - 252) / 14) : 0)
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const frena = (t) => 1 - Math.pow(1 - t, 3)
const acelera = (t) => t * t * t
const lerp = (a, b, t) => a + (b - a) * t
const tramo = (t, a, d) => Math.min(1, Math.max(0, (t - a) / d))
// Manillar del patinete (en coordenadas del dibujo) cuando su punto de apoyo está en x
function manillar(x) {
  const a = (giro(x) * Math.PI) / 180, hx = 46, hy = -115
  return [x + hx * Math.cos(a) - hy * Math.sin(a), sueloY(x) + hx * Math.sin(a) + hy * Math.cos(a)]
}
const OP0 = manillar(S0)[0] - 32, OP_SUELTA = manillar(SUELTA)[0] - 32

// Estado de la escena en el instante t (ms dentro del ciclo)
function escena(t) {
  const fuera = t >= F_ARRANCA                       // el camión cargado ya se fue: el que llega viene vacío
  const pats = HUECOS.map((hueco, i) => {
    const l = t - i * VIAJE
    if (l < 0 || fuera) return { x: S0, o: 0 }
    if (l < EMPUJE) return { x: lerp(S0, SUELTA, suave(l / EMPUJE)), o: Math.min(1, l / 300) }
    if (l < EMPUJE + RUEDA) return { x: lerp(SUELTA, hueco, frena((l - EMPUJE) / RUEDA)), o: 1 }
    return { x: hueco, o: 1 }
  })
  // camión: se va acelerando hacia la derecha y el siguiente llega frenando desde la izquierda
  const dx = t < F_SUBE ? 0 : t < F_ARRANCA ? SALIDA * acelera(tramo(t, F_SUBE, ARRANCA)) : t < F_LLEGA ? -ENTRADA * (1 - frena(tramo(t, F_ARRANCA, LLEGA))) : 0
  const visible = t < F_ARRANCA ? 1 : t < F_LLEGA ? Math.min(1, tramo(t, F_ARRANCA, LLEGA) / 0.6) : 1
  // puerta trasera y rampa: se cierran mientras el operario va a la cabina y se abren cuando llega el camión nuevo
  const puerta = t < F_BAJA ? 1 : t < F_ARRANCA ? 1 - tramo(t, F_BAJA, 600) : t < F_LLEGA ? 0 : tramo(t, F_LLEGA, ABRE)
  let op
  if (t < F_CARGA) {
    const k = Math.floor(t / VIAJE), l = t - k * VIAJE
    if (l < EMPUJE) { const m = manillar(pats[k].x); op = { x: m[0] - 32, dir: 1, anda: true, mano: m } }
    else if (l < EMPUJE + RUEDA) op = { x: OP_SUELTA, dir: 1, anda: false }
    else op = { x: lerp(OP_SUELTA, OP0, suave((l - EMPUJE - RUEDA) / VUELTA)), dir: -1, anda: true }
    op.y = sueloY(op.x)
  } else if (t < F_BAJA) { const x = lerp(OP_SUELTA, 110, tramo(t, F_CARGA, BAJA)); op = { x, y: sueloY(x), dir: -1, anda: true } }
  else if (t < F_CAMINA) op = { x: lerp(110, CABINA, suave(tramo(t, F_BAJA, CAMINA))), y: 458, dir: 1, anda: true }
  else if (t < F_SUBE) { const f = tramo(t, F_CAMINA, SUBE); op = { x: CABINA, y: 458 - 14 * f, dir: 1, o: 1 - f } }
  else if (t < F_LLEGA) op = { x: CABINA, y: 458, dir: 1, o: 0 }
  else { const f = tramo(t, F_LLEGA, VUELVE); op = { x: lerp(CABINA, OP0, suave(f)), y: 458, dir: -1, anda: f > 0.05, o: Math.min(1, f * 8) } }
  return { pats, dx, visible, puerta, op: { o: 1, mano: null, ...op } }
}

function CamionCargando({ className = '' }) {
  const svgRef = React.useRef(null), camionRef = React.useRef(null), puertaRef = React.useRef(null)
  const patRefs = [React.useRef(null), React.useRef(null), React.useRef(null)]
  const radioRefs = [React.useRef(null), React.useRef(null)]
  const opRef = React.useRef(null), piernasRef = React.useRef(null), brazoRef = React.useRef(null)

  React.useEffect(() => {
    const pintar = (t) => {
      const { pats, dx, visible, puerta, op } = escena(t)
      camionRef.current.setAttribute('transform', `translate(${dx.toFixed(1)} 0)`)
      camionRef.current.style.opacity = visible.toFixed(3)
      puertaRef.current.style.opacity = puerta.toFixed(3)
      const vuelta = ((dx / 30) * 180) / Math.PI        // las ruedas giran al avanzar (radio 30)
      radioRefs[0].current.setAttribute('transform', `rotate(${vuelta.toFixed(1)} 340 428)`)
      radioRefs[1].current.setAttribute('transform', `rotate(${vuelta.toFixed(1)} 720 428)`)
      pats.forEach((p, i) => {
        const g = patRefs[i].current
        g.setAttribute('transform', `translate(${p.x.toFixed(1)} ${sueloY(p.x).toFixed(1)}) rotate(${giro(p.x).toFixed(2)})`)
        g.style.opacity = p.o.toFixed(3)
      })
      opRef.current.setAttribute('transform', `translate(${op.x.toFixed(1)} ${op.y.toFixed(1)}) scale(${op.dir} 1)`)
      opRef.current.style.opacity = op.o.toFixed(3)
      const a = op.anda ? Math.sin((t / 1000) * Math.PI * 2 * 1.5) * 0.32 : 0.12, L = 88   // parado: piernas algo abiertas
      piernasRef.current.setAttribute('d', `M2 -88 L${(2 + Math.sin(a) * L).toFixed(1)} ${(-88 + Math.cos(a) * L).toFixed(1)} M2 -88 L${(2 - Math.sin(a) * L).toFixed(1)} ${(-88 + Math.cos(a) * L).toFixed(1)}`)
      const h = op.mano ? [(op.mano[0] - op.x) * op.dir, op.mano[1] - op.y] : [8, -88]
      const c = [h[0] / 2 - 3, (-142 + h[1]) / 2 + 7]
      brazoRef.current.setAttribute('d', `M0 -142 L${c[0].toFixed(1)} ${c[1].toFixed(1)} L${h[0].toFixed(1)} ${h[1].toFixed(1)}`)
    }
    const fija = new URLSearchParams(window.location.search).get('escena')   // depuración: ?escena=ms congela la escena en ese instante
    if (fija != null) { pintar(Number(fija) % CICLO); return }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { pintar(VIAJE + EMPUJE * 0.6); return }
    let id
    const t0 = performance.now()
    const bucle = (ahora) => {
      if (svgRef.current?.getClientRects().length) pintar((ahora - t0) % CICLO)   // no dibuja si está oculto (pantallas estrechas)
      id = requestAnimationFrame(bucle)
    }
    id = requestAnimationFrame(bucle)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <svg ref={svgRef} viewBox="0 0 900 480" className={className} style={{ overflow: 'visible' }} fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <defs>{PATINETE}</defs>
      {/* suelo */}
      <path d="M20 458 H880" strokeOpacity=".5" />
      <g ref={camionRef}>
        {/* caja de carga (vista en corte) y chasis */}
        <rect x="260" y="150" width="380" height="250" rx="6" />
        <path d="M260 300 H640" strokeOpacity=".35" strokeDasharray="2 10" />
        <path d="M250 400 H800 V418 H250 Z" />
        {/* cabina */}
        <path d="M640 400 V230 H730 L792 300 V400" />
        <path d="M656 246 H722 L768 298 H656 Z" />
        <path d="M792 352 H808" />
        {/* puerta trasera abierta y rampa */}
        <g ref={puertaRef}>
          <path d="M260 152 L214 168 V392 L260 400" />
          <path d="M260 400 L118 458" />
        </g>
        {/* ruedas (con un radio para que se vea que giran) */}
        <g fill="#081d16">
          <circle cx="340" cy="428" r="30" /><circle cx="340" cy="428" r="11" />
          <circle cx="720" cy="428" r="30" /><circle cx="720" cy="428" r="11" />
        </g>
        <path ref={radioRefs[0]} d="M340 417 V398" strokeOpacity=".6" />
        <path ref={radioRefs[1]} d="M720 417 V398" strokeOpacity=".6" />
        {/* patinetes (la animación los mueve) */}
        {patRefs.map((r, i) => <g key={i} ref={r} style={{ opacity: 0 }}><use href="#patinete" transform="scale(1.4)" /></g>)}
      </g>
      {/* operario */}
      <g ref={opRef} transform={`translate(${OP0} 458)`}>
        <circle cx="0" cy="-166" r="12" />
        <path d="M0 -154 L2 -88" />
        <path ref={piernasRef} d="M2 -88 L-10 0 M2 -88 L14 0" />
        <path ref={brazoRef} d="M0 -142 L4 -114 L8 -88" />
      </g>
    </svg>
  )
}

// Fondo de la portada. 'ilustracion' muestra el camión a la derecha (solo en pantallas anchas, para no tapar el texto).
export function FondoPortada({ ilustracion = false }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 bg-brand">
      {ilustracion && <CamionCargando className="absolute right-[3%] bottom-[10%] hidden w-[46%] max-w-[920px] opacity-40 lg:block" />}
    </div>
  )
}


// --- Efectos de la portada -------------------------------------------------------------------------------------------
// Todos respetan "reducir movimiento": con esa preferencia activada no hay animaciones y se ve el estado final.
const { useEffect, useRef, useState, useMemo } = React
const sinMov = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
const nf = new Intl.NumberFormat('es-ES')

// true cuando el elemento entra en pantalla (una sola vez)
function useEnVista(umbral = 0.25) {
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

// Número que cuenta de 'desde' a 'hasta' al hacerse visible
function Cuenta({ desde = 0, hasta, visible, dur = 1500, prefijo = '', sufijo = '' }) {
  const [v, setV] = useState(sinMov() ? hasta : desde)
  useEffect(() => {
    if (sinMov()) { setV(hasta); return }
    if (!visible) return
    let id
    const t0 = performance.now()
    const f = (n) => {
      const k = Math.min(1, (n - t0) / dur)
      setV(Math.round(desde + (hasta - desde) * (1 - Math.pow(1 - k, 3))))
      if (k < 1) id = requestAnimationFrame(f)
    }
    id = requestAnimationFrame(f)
    return () => cancelAnimationFrame(id)
  }, [visible, desde, hasta, dur])
  return <>{prefijo}{nf.format(v)}{sufijo}</>
}

// Titular que entra palabra a palabra
function Titulo({ children, className = '' }) {
  const [ref, v] = useEnVista(0.4)
  const palabras = String(children).split(' ')
  return (
    <h2 ref={ref} className={className}>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {palabras.map((w, i) => (
          <span key={i} className="inline-block overflow-hidden align-bottom">
            <span className="inline-block transition-[transform,opacity] duration-700 ease-out" style={{ transform: v ? 'none' : 'translateY(100%)', opacity: v ? 1 : 0, transitionDelay: `${i * 55}ms` }}>{w}&nbsp;</span>
          </span>
        ))}
      </span>
    </h2>
  )
}

// Bloque que aparece desde abajo
function Aparece({ children, retraso = 0, className = '' }) {
  const [ref, v] = useEnVista(0.15)
  return <div ref={ref} className={`transition-[opacity,transform] duration-700 ease-out ${className}`} style={{ opacity: v ? 1 : 0, transform: v ? 'none' : 'translateY(24px)', transitionDelay: `${retraso}ms` }}>{children}</div>
}

// Botón "magnético": se acerca un poco al cursor
function Magnetico({ children }) {
  const ref = useRef(null)
  const mover = (e) => {
    if (sinMov() || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    ref.current.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`
  }
  return <span ref={ref} onMouseMove={mover} onMouseLeave={() => { if (ref.current) ref.current.style.transform = '' }} className="inline-block transition-transform duration-200 ease-out">{children}</span>
}

function Enlace({ a, ir, children, className = '', ...p }) {
  return <a href={a} onClick={(e) => { e.preventDefault(); ir(a) }} className={className} {...p}>{children}</a>
}

// Marquesina con los datos del caso (los de la memoria)
const DATOS = ['Viajes reales de Lyft en Chicago', '637.084 viajes', '1 oct – 31 dic 2025', '5 zonas', '4 camiones', 'Horizonte de 3 días', 'Escenario esperado y peor escenario']
function Marquesina() {
  return (
    <div aria-hidden="true" className="overflow-hidden border-t border-white/15 bg-brand py-4 text-[14px] text-white/70">
      <div className="flex w-max animate-[marquesina_50s_linear_infinite] hover:[animation-play-state:paused]">
        {[0, 1].map((k) => <div key={k} className="flex shrink-0 items-center">{DATOS.map((d) => <span key={d + k} className="flex items-center whitespace-nowrap">{d}<i className="mx-8 h-1 w-1 rounded-full bg-white/40" /></span>)}</div>)}
      </div>
    </div>
  )
}

// Los tres pasos: la línea se rellena y cada paso se enciende al bajar
function PasosScroll() {
  const ol = useRef(null), linea = useRef(null)
  const [n, setN] = useState(sinMov() ? PASOS.length : 0)
  useEffect(() => {
    if (sinMov()) return
    let raf = 0
    const f = () => {
      raf = 0
      if (!ol.current) return
      const r = ol.current.getBoundingClientRect()
      const p = Math.min(1, Math.max(0, (window.innerHeight * 0.65 - r.top) / r.height))
      if (linea.current) linea.current.style.transform = `scaleY(${p})`
      setN(Math.min(PASOS.length, Math.floor(p * PASOS.length + 0.35)))
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(f) }
    f(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [])
  return (
    <ol ref={ol} className="relative mt-20 border-t border-border-strong">
      <span aria-hidden="true" className="absolute left-[19px] top-0 hidden h-full w-[2px] bg-border md:block"><span ref={linea} className="block h-full origin-top bg-brand" style={{ transform: sinMov() ? 'none' : 'scaleY(0)' }} /></span>
      {PASOS.map(([titulo, texto], i) => {
        const on = i < n
        return (
          <li key={titulo} className={`grid gap-x-12 gap-y-2 border-b border-border-strong py-9 transition-opacity duration-500 md:grid-cols-[64px_260px_1fr] md:items-baseline ${on ? 'opacity-100' : 'opacity-35'}`}>
            <span className={`relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full text-[16px] font-semibold transition-colors duration-500 ${on ? 'bg-brand text-white' : 'bg-surface text-muted border border-border-strong'}`}>{i + 1}</span>
            <h3 className="text-[28px] font-bold leading-tight tracking-[-0.01em]">{titulo}</h3>
            <p className="max-w-[60ch] text-[18px] leading-[1.55] text-ink/80">{texto}</p>
          </li>
        )
      })}
    </ol>
  )
}

// Ventana de navegador con la comparación de planes frente a "no hacer nada" (cifras del simulador, 3 días)
const EJEMPLO = [
  ['Plan de ejemplo 1', 'cambia la mitad de los bajos', 965, 192],
  ['Plan de ejemplo 2', 'cambia todos los bajos', 1121, 245],
  ['Plan de ejemplo 3', 'cambia todos y reubica 15 de Oeste a Centro', 1018, 232],
]
function DemoPortal() {
  const [ref, v] = useEnVista(0.3)
  const barra = (w, i, extra = '') => <span className={`block h-full rounded-full bg-brand transition-[width] duration-1000 ease-out ${extra}`} style={{ width: v ? `${w}%` : '0%', transitionDelay: `${300 + i * 200}ms` }} />
  return (
    <div ref={ref} className="mt-20">
      <div className="mx-auto max-w-[900px] overflow-hidden rounded-2xl border border-border-strong bg-white shadow-[0_20px_60px_rgba(0,0,0,.10)]">
        <div className="flex items-center gap-2 border-b border-border bg-surface px-4 py-3">
          <i className="h-3 w-3 rounded-full bg-border-strong" /><i className="h-3 w-3 rounded-full bg-border-strong" /><i className="h-3 w-3 rounded-full bg-border-strong" />
          <span className="ml-4 rounded-full bg-white px-4 py-1 text-[12px] text-muted">NexoPatin · Seleccionar</span>
        </div>
        <div className="px-6 py-6 md:px-8">
          <div className="grid grid-cols-[minmax(0,1.4fr)_1fr_1fr] gap-4 pb-3 text-[12px] font-semibold text-muted"><span>Plan</span><span>Beneficio 3 días</span><span>Viajes perdidos 3 días</span></div>
          <div className="grid grid-cols-[minmax(0,1.4fr)_1fr_1fr] items-center gap-4 border-t border-border bg-surface px-2 py-3 text-[14px] font-semibold"><span>No hacer nada</span><span>10.787 USD</span><span>246</span></div>
          {EJEMPLO.map(([n, d, b, p], i) => (
            <div key={n} className="grid grid-cols-[minmax(0,1.4fr)_1fr_1fr] items-center gap-4 border-t border-border px-2 py-4">
              <div><div className="text-[14px] font-semibold">{n}</div><div className="text-[12px] text-muted">{d}</div></div>
              <div><div className="text-[14px] font-semibold">+{nf.format(b)} USD</div><div className="mt-1.5 h-[6px] w-full rounded-full bg-surface-2">{barra((b / 1200) * 100, i)}</div></div>
              <div><div className="text-[14px] font-semibold">−{nf.format(p)}</div><div className="mt-1.5 h-[6px] w-full rounded-full bg-surface-2">{barra((p / 260) * 100, i)}</div></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// --- Teléfono con el mapa de la ciudad -----------------------------------------------------------------------------------
// El mapa es un dibujo esquemático de Chicago (lago al este, río, calles), no un plano real. Las posiciones son ilustrativas.
const ZONAS_MAPA = [
  ['Norte', [40, 205, 60, 165], 10], ['Norte-Centro', [30, 205, 172, 270], 14], ['Centro', [92, 212, 285, 365], 16],
  ['Oeste', [14, 92, 285, 400], 9], ['Sur', [30, 205, 412, 520], 11],
]
function puntosMapa() {
  let a = 12345
  const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return ZONAS_MAPA.flatMap(([, [x0, x1, y0, y1], n], z) => Array.from({ length: n }, () => ({
    x: x0 + rnd() * (x1 - x0), y: y0 + rnd() * (y1 - y0), z,
    cx: 150 + (rnd() - 0.5) * 36, cy: 325 + (rnd() - 0.5) * 36,          // posición "sin planificar": todos cerca del centro
    th: z === 1 || z === 2 ? 0 : 0.1 + rnd() * 0.65,                      // a partir de qué punto del deslizador aparece
  })))
}

function TelefonoMapa({ arg = 0 }) {
  const puntos = useMemo(puntosMapa, [])
  const [t, setT] = useState(sinMov() ? 100 : 0)
  const [zona, setZona] = useState(null)
  const [fuera, setFuera] = useState(() => new Set())
  const [cur, setCur] = useState(null)
  const [raiz, visible] = useEnVista(0.3)
  const inclin = useRef(null), anim = useRef(0), tRef = useRef(t), primero = useRef(true)
  tRef.current = t

  const irA = (dest, dur) => {
    cancelAnimationFrame(anim.current)
    if (sinMov()) { setT(dest); return }
    const d0 = tRef.current, t0 = performance.now()
    const f = (n) => {
      const k = Math.min(1, (n - t0) / dur)
      setT(d0 + (dest - d0) * (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2))
      if (k < 1) anim.current = requestAnimationFrame(f)
    }
    anim.current = requestAnimationFrame(f)
  }
  // Al entrar en pantalla, el mapa pasa de "sin planificar" a "con planificación"; al cambiar de argumento se mueve el deslizador
  useEffect(() => { if (!visible) return; irA(arg === 1 ? 30 : 100, primero.current ? 2600 : 1500); primero.current = false }, [visible, arg])
  useEffect(() => () => cancelAnimationFrame(anim.current), [])

  // Los patinetes se alquilan y vuelven a aparecer
  useEffect(() => {
    if (!visible || sinMov()) return
    const id = setInterval(() => {
      const i = Math.floor(Math.random() * puntos.length)
      setFuera((s) => new Set(s).add(i))
      setTimeout(() => setFuera((s) => { const n = new Set(s); n.delete(i); return n }), 2600)
    }, 1700)
    return () => clearInterval(id)
  }, [visible, puntos])

  const mover = (e) => {
    if (sinMov() || !inclin.current) return
    const r = e.currentTarget.getBoundingClientRect()
    inclin.current.style.transform = `perspective(1000px) rotateY(${((e.clientX - r.left) / r.width - 0.5) * 14}deg) rotateX(${-((e.clientY - r.top) / r.height - 0.5) * 10}deg)`
  }
  const sobreMapa = (e) => { const r = e.currentTarget.getBoundingClientRect(); setCur({ x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 600 }) }

  const s = 0.3 + 0.7 * (t / 100)
  const filas = puntos.map((p, i) => {
    const f = Math.max(0, Math.min(1, (t / 100 - p.th) / 0.15))
    return { ...p, i, f: fuera.has(i) ? 0 : f, px: p.cx + (p.x - p.cx) * s, py: p.cy + (p.y - p.cy) * s }
  })
  const disponibles = filas.filter((p) => p.f > 0.5).length

  return (
    <div ref={raiz}>
      <div className="p-4" onMouseMove={mover} onMouseLeave={() => { if (inclin.current) inclin.current.style.transform = '' }}>
        <div ref={inclin} className="relative mx-auto w-[300px] transition-transform duration-150 ease-out" role="img" aria-label="Ilustración de la aplicación de alquiler: mapa de la ciudad con patinetes disponibles en todas las zonas">
          <div className="rounded-[52px] bg-brand p-[10px] shadow-[0_30px_80px_rgba(0,0,0,.25)]">
            <div className="relative overflow-hidden rounded-[42px] bg-white" style={{ aspectRatio: '300 / 600' }} onMouseMove={sobreMapa} onMouseLeave={() => setCur(null)}>
              <svg viewBox="0 0 300 600" className="absolute inset-0 h-full w-full" aria-hidden="true">
                <rect width="300" height="600" fill="#eef4ef" />
                <g stroke="#d3ddd5" strokeWidth="1.2">
                  {Array.from({ length: 12 }, (_, i) => <path key={'h' + i} d={`M0 ${70 + i * 46} H230`} />)}
                  {Array.from({ length: 8 }, (_, i) => <path key={'v' + i} d={`M${14 + i * 28} 0 V600`} />)}
                </g>
                <g stroke="#d3ddd5" strokeWidth="2.4" fill="none" strokeLinecap="round">
                  <path d="M0 520 L150 330 L215 250" /><path d="M20 90 L120 250 L150 330" /><path d="M60 0 L90 600" strokeOpacity=".7" />
                </g>
                <rect x="150" y="410" width="48" height="60" rx="8" fill="#d3ddd5" /><rect x="40" y="190" width="42" height="34" rx="8" fill="#d3ddd5" />
                <path d="M225 305 C190 305 170 312 150 330 M150 330 C130 300 120 270 100 240 M150 330 C140 370 120 410 110 470" stroke="#9fb2a6" strokeWidth="9" fill="none" strokeLinecap="round" />
                <path d="M238 0 C218 120 228 200 214 290 C208 360 226 440 244 600 H300 V0Z" fill="#d3ddd5" />
                <g stroke="#9fb2a6" strokeWidth="1.5" fill="none" strokeLinecap="round"><path d="M258 120 q10 -5 20 0 t20 0" /><path d="M262 260 q10 -5 20 0 t20 0" /><path d="M266 400 q10 -5 20 0 t20 0" /><path d="M270 520 q10 -5 20 0" /></g>
                {zona != null && (() => { const [, [x0, x1, y0, y1]] = ZONAS_MAPA[zona]; return <rect x={x0 - 8} y={y0 - 8} width={x1 - x0 + 16} height={y1 - y0 + 16} rx="14" fill="#5b6b63" fillOpacity=".05" stroke="#5b6b63" strokeDasharray="4 4" strokeWidth="1.4" /> })()}
                <g fontSize="9" fontWeight="600" fill="#9fb2a6" letterSpacing="1.2">
                  <text x="50" y="56">NORTE</text><text x="36" y="166">NORTE-CENTRO</text><text x="118" y="280">CENTRO</text><text x="16" y="282">OESTE</text><text x="36" y="408">SUR</text>
                </g>
                {filas.map((p) => {
                  const k = cur ? Math.max(0, 1 - Math.hypot(cur.x - p.px, cur.y - p.py) / 55) : 0
                  const op = p.f * (zona != null && zona !== p.z ? 0.15 : 1)
                  return (
                    <g key={p.i} style={{ opacity: op, transition: 'opacity .5s' }}>
                      <circle cx={p.px} cy={p.py} r={7.5 + 5 * k} fill="#5b6b63" fillOpacity=".12" className="animate-[pulso_2.8s_ease-in-out_infinite]" style={{ transformBox: 'fill-box', transformOrigin: 'center', animationDelay: `${(p.i % 7) * 0.4}s` }} />
                      <circle cx={p.px} cy={p.py} r={4.2 + 3.2 * k} fill="#5b6b63" stroke="#ffffff" strokeWidth="1.6" />
                    </g>
                  )
                })}
              </svg>
              <div className="absolute left-1/2 top-[10px] h-[26px] w-[90px] -translate-x-1/2 rounded-full bg-brand" />
              <div className="absolute inset-x-0 top-0 flex items-center justify-between px-8 pt-[14px] text-[12px] font-semibold"><span>9:41</span><span aria-hidden="true">●●●</span></div>
              <div className="absolute inset-x-3 bottom-3 rounded-3xl bg-white px-5 py-4 shadow-[0_8px_30px_rgba(0,0,0,.18)]">
                <div className="flex items-baseline justify-between">
                  <div className="text-[15px] font-bold leading-tight">Patinetes disponibles</div>
                  <div className="text-[22px] font-bold tabular-nums leading-none" aria-live="off">{disponibles}</div>
                </div>
                <div className="mt-0.5 text-[12px] text-muted">{t < 50 ? 'Solo en el centro' : 'En las 5 zonas de la ciudad'}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {ZONAS_MAPA.map(([z], i) => (
                    <button key={z} type="button" onMouseEnter={() => setZona(i)} onMouseLeave={() => setZona(null)} onFocus={() => setZona(i)} onBlur={() => setZona(null)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${zona === i ? 'bg-brand text-white' : 'bg-surface-2 hover:bg-border'}`}>{z}</button>
                  ))}
                </div>
                <div className="mt-3 flex h-11 items-center justify-center rounded-full bg-brand text-[14px] font-semibold text-white">Desbloquear</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-2 w-[300px]">
        <div className="flex justify-between text-[12px] font-medium text-muted"><span>Sin planificar</span><span>Con planificación</span></div>
        <input type="range" min="0" max="100" value={Math.round(t)} onChange={(e) => { cancelAnimationFrame(anim.current); setT(Number(e.target.value)) }} aria-label="Ver la ciudad sin planificar o con planificación" className="mt-2" />
      </div>
    </div>
  )
}

function Clientes() {
  const [arg, setArg] = useState(0)
  const refs = useRef([])
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setArg(Number(e.target.dataset.i)) }), { rootMargin: '-40% 0px -40% 0px' })
    refs.current.forEach((el) => el && o.observe(el))
    return () => o.disconnect()
  }, [])
  const ARGS = [['Disponibilidad en toda la ciudad', 'La flota cargada se reparte según la demanda esperada de cada zona, no solo donde ya había patinetes.'], ['Menos viajes perdidos', 'Cada viaje perdido es un cliente que no encontró un patinete con batería. Planificar los cambios de batería los reduce.'], ['Un servicio en el que confiar', 'Si siempre hay uno cerca, el cliente deja de buscar alternativas.']]
  return (
    <section id="clientes" className="bg-surface px-6 py-24 md:px-14 md:py-32">
      <div className="mx-auto grid max-w-[1100px] items-start gap-16 md:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <Titulo className="max-w-[640px] text-[clamp(30px,3.6vw,52px)] font-bold leading-[1.12] tracking-[-0.02em]">Una buena planificación también la nota el cliente</Titulo>
          <Aparece retraso={200}>
            <p className="mt-6 max-w-[560px] text-[18px] leading-[1.55] text-muted">Cuando los patinetes cargados están donde hay demanda, quien abre la aplicación encuentra uno cerca, sea cual sea la zona y la hora.</p>
          </Aparece>
          <ul className="mt-10">
            {ARGS.map(([t, d], i) => (
              <li key={t} ref={(el) => { refs.current[i] = el }} data-i={i} className={`flex min-h-[32vh] flex-col justify-center border-t border-border-strong py-8 transition-opacity duration-500 ${arg === i ? 'opacity-100' : 'opacity-35'}`}>
                <h3 className="text-[24px] font-bold">{t}</h3>
                <p className="mt-2 max-w-[520px] text-[17px] leading-relaxed text-muted">{d}</p>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="md:sticky md:top-20">
            <TelefonoMapa arg={arg} />
          <figure className="mx-auto mt-5 w-[300px] rounded-3xl bg-white px-6 py-5 shadow-[0_8px_30px_rgba(0,0,0,.08)]">
            <div className="flex gap-1" role="img" aria-label="5 estrellas de 5">
              {Array.from({ length: 5 }, (_, i) => <svg key={i} width="20" height="20" viewBox="0 0 24 24" fill="#5b6b63" aria-hidden="true"><path d="m12 2.8 2.9 6 6.5.9-4.7 4.6 1.1 6.5L12 17.6l-5.8 3.2 1.1-6.5L2.6 9.7l6.5-.9L12 2.8Z" /></svg>)}
            </div>
            <blockquote className="mt-3 text-[15px] leading-relaxed">Abro la aplicación y siempre hay un patinete cargado a pocos pasos, también por la noche.</blockquote>
            <figcaption className="mt-3 text-[12px] text-muted">Reseña de ejemplo</figcaption>
          </figure>
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Portada({ ir }) {
  const hero = useRef(null), barra = useRef(null)
  const [pasado, setPasado] = useState(false)
  const [activa, setActiva] = useState(null)
  const [refCifras, vCifras] = useEnVista(0.3)
  const [refTabla, vTabla] = useEnVista(0.2)

  // Barra de progreso y cabecera que cambia de color al salir del hero
  useEffect(() => {
    let raf = 0
    const f = () => {
      raf = 0
      const h = document.documentElement
      if (barra.current) barra.current.style.transform = `scaleX(${h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)})`
      setPasado(window.scrollY > (hero.current ? hero.current.offsetHeight - 72 : 600))
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(f) }
    f(); window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on)
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [])
  // Sección activa para subrayar su enlace
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return
    const o = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setActiva(e.target.id === 'inicio' ? null : e.target.id) }), { rootMargin: '-45% 0px -50% 0px' })
    ;['inicio', 'como', 'efectos', 'clientes'].forEach((id) => { const el = document.getElementById(id); if (el) o.observe(el) })
    return () => o.disconnect()
  }, [])

  const enl = `hidden md:inline text-[15px] font-medium underline-offset-[10px] decoration-2 transition-colors ${pasado ? 'text-muted hover:text-ink' : 'text-white/80 hover:text-white'}`
  const marca = (id) => (activa === id ? 'underline' : '')
  const BOTON_FOCO = 'group inline-flex h-12 items-center gap-2 rounded-lg bg-foco px-6 text-[16px] font-semibold text-sobre-foco hover:brightness-110 active:scale-[.98] transition-[filter,transform]'
  const BOTON_CTA = 'group inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-[16px] font-medium text-ink hover:bg-white/85 active:scale-[.98] transition-[background-color,transform]'

  return (
    <div className="portada min-h-screen bg-white text-ink">
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[3px] mix-blend-difference"><div ref={barra} className="h-full origin-left bg-white" style={{ transform: 'scaleX(0)' }} /></div>

      <header className={`sticky top-0 z-30 border-b transition-colors duration-300 ${pasado ? 'border-border bg-white/90 text-ink backdrop-blur' : 'border-transparent bg-brand text-white'}`}>
        <nav aria-label="Principal" className="mx-auto flex h-[72px] items-center justify-between gap-6 px-6 md:px-14">
          <a href="/" onClick={(e) => { e.preventDefault(); ir('/') }} aria-label="NexoPatin, inicio" className="inline-flex"><Logo className="text-[24px]" /></a>
          <div className="flex items-center gap-2 md:gap-8">
            <a href="#como" className={`${enl} ${marca('como')}`}>Cómo funciona</a>
            <a href="#efectos" className={`${enl} ${marca('efectos')}`}>Resultados</a>
            <a href="#clientes" className={`${enl} ${marca('clientes')}`}>Tus clientes</a>
            <Enlace a="/acceso" ir={ir} className={`inline-flex h-10 items-center rounded-full border px-5 text-[15px] font-medium transition-colors ${pasado ? 'border-brand bg-brand text-white hover:bg-brand/85' : 'border-white/40 text-white hover:bg-white/10'}`}>Entrar</Enlace>
          </div>
        </nav>
      </header>

      <section id="inicio" ref={hero} className="relative overflow-hidden bg-brand text-white">
        <FondoPortada ilustracion />
        <div className="relative z-10 flex min-h-[max(640px,calc(100vh-72px))] flex-col justify-between px-6 pt-20 pb-10 md:px-14 md:pt-28">
          <div className="max-w-[860px]">
            <h1 className="entra text-white text-[clamp(40px,5.6vw,80px)] font-bold leading-[1.06] tracking-[-0.02em] text-balance" style={{ '--d': '0ms' }}>
              Un patinete sin batería no factura. Una flota mal operada, tampoco.
            </h1>
            <p className="entra mt-10 max-w-[680px] text-[19px] leading-[1.55] text-white/80" style={{ '--d': '90ms' }}>
              Cada noche decides dónde cambiar baterías y qué patinetes mover. Compara los planes y mira qué pasará con cada uno antes de enviar los camiones.
            </p>
            <div className="entra mt-10 flex flex-wrap items-center gap-x-8 gap-y-5" style={{ '--d': '180ms' }}>
              <Enlace a="/acceso" ir={ir} className={BOTON_FOCO}>Empezar a planificar</Enlace>
              <a href="#como" className="text-[16px] font-medium underline underline-offset-4 decoration-white/60 hover:decoration-white">Ver cómo funciona</a>
            </div>
          </div>
        </div>
        <Marquesina />
      </section>

      <section id="como" className="bg-surface px-6 py-24 md:px-14 md:py-32">
        <div className="mx-auto max-w-[1100px]">
          <Titulo className="mx-auto max-w-[900px] text-center text-[clamp(30px,3.6vw,52px)] font-bold leading-[1.12] tracking-[-0.02em]">Tres pasos para llegar a una decisión</Titulo>
          <Aparece retraso={200}><p className="mx-auto mt-6 max-w-[640px] text-center text-[18px] leading-[1.55] text-muted">De muchos planes posibles al que ejecutas, sabiendo qué pasa en el escenario esperado y en el peor.</p></Aparece>
          <PasosScroll />
          <DemoPortal />
        </div>
      </section>

      <section id="efectos" className="bg-white px-6 py-24 md:px-14 md:py-32">
        <div className="mx-auto max-w-[1100px]">
          <Titulo className="mx-auto max-w-[900px] text-center text-[clamp(30px,3.6vw,52px)] font-bold leading-[1.12] tracking-[-0.02em]">Lo que cambia cuando planificas la noche</Titulo>
          <Aparece retraso={200}><p className="mx-auto mt-6 max-w-[680px] text-center text-[18px] leading-[1.55] text-muted">La misma flota y la misma demanda, con y sin planificación.</p></Aparece>

          <div ref={refCifras} className="mt-16 grid gap-6 md:grid-cols-3">
            {[
              [<>246 → <Cuenta desde={246} hasta={1} visible={vCifras} dur={1800} /></>, 'viajes perdidos en 3 días', 'Casi toda la demanda que se perdía se atiende.'],
              [<Cuenta desde={0} hasta={13} visible={vCifras} prefijo="+" sufijo=" %" />, 'ingresos en 3 días', 'De 10.787 a 12.184 USD de ingresos por viajes.'],
              [<Cuenta desde={0} hasta={10} visible={vCifras} prefijo="+" sufijo=" %" />, 'beneficio en 3 días', 'Ya descontados los 276 USD de camiones.'],
            ].map(([n, t, d], i) => (
              <div key={t} className="rounded-3xl border border-border bg-surface px-8 py-9 transition-[opacity,transform] duration-700 ease-out" style={{ opacity: vCifras ? 1 : 0, transform: vCifras ? 'none' : 'translateY(24px)', transitionDelay: `${i * 120}ms` }}>
                <div className="text-[clamp(40px,4.4vw,64px)] font-bold leading-none tracking-[-0.03em] tabular-nums">{n}</div>
                <div className="mt-3 text-[18px] font-semibold">{t}</div>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>

          <div ref={refTabla} className="mt-10 overflow-x-auto rounded-3xl border border-border">
            <table className="w-full min-w-[720px] border-collapse text-[16px]">
              <caption className="sr-only">Comparación entre no planificar y dos planes de ejemplo, a 3 días, valor esperado</caption>
              <thead>
                <tr className="bg-surface text-left">
                  <th scope="col" className="px-6 py-5 font-semibold text-muted">A 3 días (valor esperado)</th>
                  <th scope="col" className="px-6 py-5 text-right font-semibold">Sin planificar</th>
                  <th scope="col" className="px-6 py-5 text-right font-semibold">Plan parcial<span className="block text-[13px] font-normal text-muted">cambia la mitad de los bajos</span></th>
                  <th scope="col" className={`px-6 py-5 text-right font-semibold transition-colors duration-700 delay-[1400ms] ${vTabla ? 'bg-brand text-white' : 'bg-surface text-ink'}`}>Plan completo<span className={`block text-[13px] font-normal transition-colors duration-700 delay-[1400ms] ${vTabla ? 'text-white/70' : 'text-muted'}`}>cambia todos los bajos</span></th>
                </tr>
              </thead>
              <tbody>
                {[['Viajes perdidos', '246', '54', '1'], ['Ingresos por viajes', '10.787 USD', '11.876 USD', '12.184 USD'], ['Coste de camiones', '0 USD', '124 USD', '276 USD'], ['Beneficio', '10.787 USD', '11.752 USD', '11.908 USD']].map(([k, a, b, c], i) => (
                  <tr key={k} className="border-t border-border transition-[opacity,transform] duration-700 ease-out" style={{ opacity: vTabla ? 1 : 0, transform: vTabla ? 'none' : 'translateY(14px)', transitionDelay: `${i * 220}ms` }}>
                    <th scope="row" className="px-6 py-5 text-left font-semibold">{k}</th>
                    <td className="px-6 py-5 text-right text-muted">{a}</td>
                    <td className="px-6 py-5 text-right">{b}</td>
                    <td className="bg-surface px-6 py-5 text-right font-bold">{c}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Aparece><p className="mx-auto mt-6 max-w-[820px] text-center text-[14px] leading-relaxed text-muted">
            Simulación con viajes reales de Lyft en Chicago (oct–dic 2025) y una flota de ejemplo de 357 patinetes: 251 cargados y 106 con batería baja. Hoy es un día más barato no hacer nada, pero a los dos o tres días los patinetes sin batería dejan de poder alquilarse. Los valores son los esperados del simulador, no una promesa de resultados.
          </p></Aparece>
        </div>
      </section>

      <Clientes />

      <section className="bg-brand px-6 py-24 text-white md:px-14 md:py-28">
        <div className="mx-auto flex max-w-[1100px] flex-col items-start justify-between gap-10 md:flex-row md:items-center">
          <Titulo className="max-w-[640px] text-[clamp(30px,3.6vw,52px)] font-bold leading-[1.12] tracking-[-0.02em]">Empieza seleccionando los planes de esta noche</Titulo>
          <Enlace a="/acceso" ir={ir} className={`${BOTON_CTA} shrink-0`}>Empezar a planificar</Enlace>
        </div>
      </section>
    </div>
  )
}
