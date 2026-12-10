import React, { useMemo, useState } from 'react'
import { useSesion } from './store.jsx'
import { IconOk } from './components/ui.jsx'
import { Entra, NumeroVivo } from './components/efectos.jsx'
import { LETRAS, num } from './utils.js'

// Portal del jefe de logística: bienvenida, estado actual de la flota y entrada a "Planificar la noche".
// Dentro de Planificar está el proceso Seleccionar → Comparar → Decidir. El portal no recomienda planes.

function Dato({ titulo, valor, nota }) {
  return (
    <div className="panel rounded-2xl px-6 py-5">
      <div className="text-[14px] text-muted">{titulo}</div>
      <div className="mt-1 text-[40px] font-bold leading-none tracking-[-0.02em] tabular-nums"><NumeroVivo valor={valor} /></div>
      {nota && <div className="mt-2 text-[13px] text-muted">{nota}</div>}
    </div>
  )
}

// Mini mapa de la flota (dibujo esquemático de la ciudad): un punto negro = 6 patinetes cargados, un punto hueco = 6 con batería baja
const RECT = { Norte: [40, 205, 62, 165], 'Norte-Centro': [30, 205, 172, 270], Centro: [92, 212, 285, 365], Oeste: [14, 92, 285, 400], Sur: [30, 205, 412, 520] }
const POR_PUNTO = 6
function azar(semilla) {
  let a = semilla
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
function FlotaMapa({ zonas, cargados, bajos, hover, setHover }) {
  const puntos = useMemo(() => zonas.flatMap((z, i) => {
    const r = RECT[z]; if (!r) return []
    const rnd = azar(9000 + i * 77)
    const pos = () => [r[0] + rnd() * (r[1] - r[0]), r[2] + rnd() * (r[3] - r[2])]
    return [
      ...Array.from({ length: Math.ceil((cargados[i] || 0) / POR_PUNTO) }, () => ({ z, hueco: false, p: pos() })),
      ...Array.from({ length: Math.ceil((bajos[i] || 0) / POR_PUNTO) }, () => ({ z, hueco: true, p: pos() })),
    ]
  }), [zonas, cargados, bajos])
  return (
    <div>
      <svg viewBox="0 40 250 500" className="mx-auto h-[400px] w-auto max-w-full overflow-visible rounded-2xl" role="img" aria-label="Mapa esquemático de la ciudad con los patinetes cargados y con batería baja por zona" onMouseLeave={() => setHover(null)}>
        <rect x="0" y="40" width="250" height="500" fill="#eef4ef" rx="16" />
        <g stroke="#d3ddd5" strokeWidth="1.2">{Array.from({ length: 11 }, (_, i) => <path key={'h' + i} d={`M0 ${64 + i * 46} H215`} />)}{Array.from({ length: 8 }, (_, i) => <path key={'v' + i} d={`M${14 + i * 28} 40 V540`} />)}</g>
        <path d="M225 305 C190 305 170 312 150 330 M150 330 C130 300 120 270 100 240 M150 330 C140 370 120 410 110 470" stroke="#9fb2a6" strokeWidth="8" fill="none" strokeLinecap="round" />
        <path d="M232 40 C218 120 228 200 214 290 C208 360 226 440 240 540 H250 V40Z" fill="#d3ddd5" />
        {zonas.map((z) => { const r = RECT[z]; return r && hover === z ? <rect key={z} x={r[0] - 8} y={r[2] - 8} width={r[1] - r[0] + 16} height={r[3] - r[2] + 16} rx="14" fill="#5b6b63" fillOpacity=".06" stroke="#5b6b63" strokeDasharray="4 4" strokeWidth="1.4" /> : null })}
        {puntos.map((d, i) => (
          <circle key={i} cx={d.p[0]} cy={d.p[1]} r="4.4" fill={d.hueco ? '#e0a43a' : '#2f9e77'} stroke="#ffffff" strokeWidth={d.hueco ? 1.6 : 1.4}
            style={{ opacity: hover && hover !== d.z ? 0.15 : 1, transition: 'opacity .25s' }} />
        ))}
        {zonas.map((z) => { const r = RECT[z]; return r ? <rect key={z} x={r[0] - 8} y={r[2] - 8} width={r[1] - r[0] + 16} height={r[3] - r[2] + 16} fill="transparent" onMouseEnter={() => setHover(z)} /> : null })}
      </svg>
      <div className="mt-3 flex items-center justify-center gap-5 text-[12px] text-muted">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-cargado" />Cargados</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-bajo" />Batería baja</span>
        <span>1 punto = {POR_PUNTO}</span>
      </div>
    </div>
  )
}

// Foto del panel principal (frontend/public/img/inicio.png): columna propia a la derecha, se funde con el verde a la izquierda
function FotoPanel() {
  return (
    <div aria-hidden="true" className="relative w-[30%] shrink-0 self-stretch">
      <img src="/img/inicio.png" alt="" onError={(e) => { e.currentTarget.style.display = 'none' }} className="absolute inset-0 h-full w-full object-cover object-[30%_72%] [mask-image:linear-gradient(to_right,transparent,black_30%)]" />
    </div>
  )
}

export default function Inicio({ estado, ir, enviado, usuario }) {
  const { s } = useSesion()
  const [hover, setHover] = useState(null)
  const nBandeja = s.bandeja.filter(Boolean).length
  const elegido = s.elegido != null
  const nombre = usuario?.nombre?.split(/\s+/)[0]
  const lim = s.limites || {}
  const zonas = estado.zonas
  const cargados = zonas.map((z) => estado.cargados[z] || 0)
  const bajos = zonas.map((z) => estado.bajos[z] || 0)
  const totC = cargados.reduce((a, b) => a + b, 0), totB = bajos.reduce((a, b) => a + b, 0)
  const demanda = estado.demanda_zona || []
  const tope = Math.max(1, ...cargados, ...bajos)

  // Estado de la planificación de esta noche
  const estadoPlan = enviado ? 'enviada' : elegido ? 'lista' : nBandeja > 0 ? 'en curso' : 'pendiente'
  const textoEstado = {
    pendiente: 'Todavía no has empezado. Elige de 2 a 3 planes, compáralos y decide cuál ejecutan los camiones.',
    'en curso': `Llevas ${nBandeja} ${nBandeja === 1 ? 'plan' : 'planes'} en tu bandeja. Puedes seguir seleccionando o pasar a comparar.`,
    lista: `Has elegido el plan ${LETRAS[s.elegido]}. Solo falta revisar la hoja de ruta y enviarla al equipo.`,
    enviada: `La ruta de esta noche ya se envió al equipo (${enviado?.etiqueta}). Ya no se puede cambiar.`,
  }[estadoPlan]
  const destino = enviado ? '/decidir' : elegido ? '/decidir' : nBandeja >= 2 ? '/comparar' : '/opciones'
  const boton = enviado ? 'Ver la ruta enviada' : estadoPlan === 'pendiente' ? 'Planificar la noche' : 'Continuar la planificación'

  return (
    <div>
      <Entra i={0}>
        <section className="pb-28">
          <h1 className="text-[clamp(40px,4vw,64px)] font-bold leading-[1.05] tracking-[-0.025em]">Bienvenido{nombre ? `, ${nombre}` : ''}</h1>
        </section>
      </Entra>
    <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-12 items-start">
      <div className="min-w-0">
        {/* Planificar la noche: la acción principal del portal */}
        <Entra i={1}>
          <section aria-labelledby="planificar" className="relative flex overflow-hidden rounded-3xl bg-brand text-white shadow-[0_24px_60px_-24px_rgb(8_29_22/.55)]">
            <div className="relative z-10 grid min-w-0 flex-1 grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-center gap-10 py-10 pl-12 pr-4">
              <div>
                <div className="text-[13px] font-semibold uppercase tracking-[0.1em] text-white/60">{{ pendiente: 'Pendiente', 'en curso': 'En curso', lista: 'Casi lista', enviada: 'Enviada' }[estadoPlan]}</div>
                <h2 id="planificar" className="mt-2 text-[clamp(30px,2.8vw,44px)] font-bold leading-[1.1] tracking-[-0.02em]">Planificar la noche</h2>
                <p className="mt-4 max-w-[560px] text-[17px] leading-relaxed text-white/75">{textoEstado}</p>
                <button onClick={() => ir(destino)} className="group mt-8 inline-flex h-14 items-center gap-2.5 rounded-full bg-foco px-8 text-[17px] font-semibold text-sobre-foco hover:brightness-110 active:scale-[.98] transition-[background-color,transform]">
                  {boton}
                </button>
              </div>
              <ol className="list-none m-0 grid gap-3 p-0" aria-label="Pasos de la planificación">
                {[['Seleccionar', 'Elige hasta 3 planes', nBandeja >= 2 || !!enviado], ['Comparar', 'Míralos lado a lado', elegido || !!enviado], ['Decidir', 'Revisa la ruta y envíala', !!enviado]].map(([t, d, hecho], i) => (
                  <li key={t} className="flex items-center gap-4 rounded-2xl bg-white/10 px-5 py-4 backdrop-blur-[2px]">
                    <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-bold ${hecho ? 'bg-white text-ink' : 'border border-white/50 text-white'}`}>{hecho ? <IconOk size={17} strokeWidth={2.6} /> : i + 1}</span>
                    <span><b className="block text-[16px]">{t}</b><span className="text-[14px] text-white/65">{d}</span></span>
                  </li>
                ))}
              </ol>
            </div>
            <FotoPanel />
          </section>
        </Entra>

        {/* Estado actual de la flota */}
        <section aria-labelledby="flota" className="mt-14">
          <Entra i={2}>
            <div className="mb-5 flex items-baseline justify-between gap-4">
              <h2 id="flota" className="text-[28px] font-bold tracking-[-0.01em]">Estado de la flota</h2>
              <span className="text-[14px] text-muted">{estado.flota_de_hoy ? 'Cargada para esta noche' : `Última carga: ${estado.fecha_flota}`}</span>
            </div>
            <div className="grid grid-cols-4 gap-5">
              <Dato titulo="Patinetes cargados" valor={totC} nota="en las 5 zonas" />
              <Dato titulo="Con batería baja" valor={totB} nota="por cambiar" />
              <Dato titulo="Cargados en el taller" valor={estado.stock_taller} nota="reserva disponible" />
              <Dato titulo="Camiones" valor={estado.n_camiones || 4} nota="disponibles esta noche" />
            </div>
          </Entra>

          <Entra i={3}>
            <div className="mt-5 panel rounded-2xl px-8 py-7">
              <div onMouseLeave={() => setHover(null)}>
                <h3 className="mb-3 text-[18px] font-semibold">Por zona</h3>
                <div className="grid grid-cols-[150px_1fr_130px] gap-5 pb-2 text-[12px] text-muted"><span>Zona</span><span>Cargados · batería baja</span><span className="text-right">Demanda mañana</span></div>
                {zonas.map((z, i) => (
                  <div key={z} onMouseEnter={() => setHover(z)} className={`grid grid-cols-[150px_1fr_130px] items-center gap-5 rounded-xl border-t border-border px-0 py-4 transition-colors ${hover === z ? 'bg-surface' : ''}`}>
                    <span className="pl-2 font-semibold">{z}</span>
                    <div className="grid gap-1.5">
                      <div className="flex items-center gap-3"><div className="h-[9px] rounded-full bg-cargado transition-[width] duration-1000 ease-out" style={{ width: `${(cargados[i] / tope) * 100}%`, minWidth: 3 }} /><span className="text-[13px]"><NumeroVivo valor={cargados[i]} /></span></div>
                      <div className="flex items-center gap-3"><div className="h-[9px] rounded-full bg-bajo transition-[width] duration-1000 ease-out" style={{ width: `${(bajos[i] / tope) * 100}%`, minWidth: 3 }} /><span className="text-[13px] text-muted"><NumeroVivo valor={bajos[i]} /></span></div>
                    </div>
                    <span className="pr-2 text-right text-[18px] font-bold">≈ {num(demanda[i] ?? 0)}</span>
                  </div>
                ))}
              </div>
            </div>
          </Entra>
        </section>
      </div>

      {/* Columna derecha: límites y perfil */}
      <Entra i={4} className="sticky top-6">
        <aside aria-label="Límites y perfil" className="grid gap-5">
          <div className="panel rounded-2xl p-6 transition-shadow hover:shadow-[0_8px_30px_rgba(0,0,0,.08)]">
            <h2 className="mb-4 text-[19px] font-bold">Límites de los planes</h2>
            <dl className="grid gap-3 text-[14px]">
              {[['Coste máximo', lim.coste_max != null ? `${num(lim.coste_max)} USD` : 'Sin límite'], ['Demanda mínima', lim.demanda_min != null ? `${num(lim.demanda_min * 100, 1)} %` : 'Sin límite'], ['Reserva del taller', lim.reserva_min != null ? `${num(lim.reserva_min)} cargados` : 'Sin límite']].map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
              ))}
            </dl>
            <button onClick={() => ir('/limites')} className="group mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-border-strong font-medium hover:bg-surface">Cambiar límites</button>
          </div>
          <div className="panel rounded-2xl p-6 transition-shadow hover:shadow-[0_8px_30px_rgba(0,0,0,.08)]">
            <h2 className="mb-4 text-[19px] font-bold">Mi perfil</h2>
            <div className="text-[17px] font-semibold">{usuario?.nombre}</div>
            <div className="text-[14px] text-muted">{usuario?.rol === 'jefe' ? 'Jefe de logística' : usuario?.rol}</div>
            <button onClick={() => ir('/perfil')} className="group mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-border-strong font-medium hover:bg-surface">Ver perfil</button>
          </div>
        </aside>
      </Entra>
    </div>
    </div>
  )
}
