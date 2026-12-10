import React, { useEffect, useState } from 'react'
import { getEstado, getMapa, getYo, getConfirmado, salir } from './api.js'
import { SesionProvider, useSesion } from './store.jsx'
import { useRuta } from './router.js'
import { IconAtras, IconInicio, IconLista, IconLimites, IconPerfil, IconSalir, Stepper, Logo } from './components/ui.jsx'
import { Esqueleto } from './components/efectos.jsx'
import Portada from './Portada.jsx'
import Acceso from './Acceso.jsx'
import Perfil from './Perfil.jsx'
import Inicio from './Inicio.jsx'
import Opciones from './Opciones.jsx'
import PlanPropio from './PlanPropio.jsx'
import Comparar from './Comparar.jsx'
import Decidir from './Decidir.jsx'
import { Limites } from './pages.jsx'

// Barra lateral: Inicio, Seleccionar, Límites y Perfil (los pasos del proceso se navegan desde la barra de pasos de la cabecera)
const LATERAL = [['/inicio', 'Inicio', IconInicio], ['/opciones', 'Seleccionar', IconLista], ['/limites', 'Límites', IconLimites], ['/perfil', 'Perfil', IconPerfil]]

const ROLES = { admin: 'Administrador', jefe: 'Jefe' }

// Firma del estado de la flota: si el administrador lo cambia, se vacía la bandeja y se regeneran los planes
const firmaDe = (e) => JSON.stringify([e.fecha, e.tipo_dia, e.cargados, e.bajos, e.stock_taller])

function Aplicacion() {
  const { s, set, reiniciar } = useSesion()
  const [ruta, ir] = useRuta()
  const [estado, setEstado] = useState(null)
  const [mapa, setMapa] = useState(null)
  const [usuario, setUsuario] = useState(null)
  const [enviado, setEnviado] = useState(undefined)     // plan enviado esta noche (null si aún no); undefined mientras carga
  const [error, setError] = useState(null)

  const [aviso, setAviso] = useState(false)
  const [desde, setDesde] = useState(null)         // pantalla desde la que se abrió Límites (para volver a ella)
  const [ranura, setRanura] = useState(null)       // barra superior (todo el ancho, encima de la barra lateral)

  // La barra lateral empieza bajo la cabecera y, al bajar, sube hasta arriba. --alto-cabecera lo usan las pantallas de alto fijo.
  useEffect(() => {
    if (!ranura) return
    const raiz = document.documentElement
    const actualizar = () => {
      const esc = parseFloat(getComputedStyle(raiz).getPropertyValue('--escala')) || 1
      const h = ranura.offsetHeight
      raiz.style.setProperty('--alto-cabecera', h + 'px')
      raiz.style.setProperty('--tope-lateral', Math.max(0, h - window.scrollY / esc) + 'px')
    }
    const ro = new ResizeObserver(actualizar)
    ro.observe(ranura)
    window.addEventListener('scroll', actualizar, { passive: true })
    window.addEventListener('resize', actualizar)
    actualizar()
    return () => { ro.disconnect(); window.removeEventListener('scroll', actualizar); window.removeEventListener('resize', actualizar) }
  }, [ranura])
  const publica = ruta === '/' || ruta === '/acceso'
  const planificando = ['/opciones', '/plan-propio', '/comparar', '/decidir'].includes(ruta)
  // Con la noche cerrada (ruta enviada) ya no se planifica: Seleccionar, Plan propio y Comparar llevan a la ruta enviada
  useEffect(() => {
    if (enviado && ['/opciones', '/plan-propio', '/comparar'].includes(ruta)) ir('/decidir', true)
  }, [enviado, ruta, ir])
  const refrescarEnviado = () => getConfirmado().then((r) => setEnviado(r.plan)).catch(() => {})

  // Las páginas de la aplicación exigen sesión: sin ella, la API responde 401 y api.js lleva al acceso
  useEffect(() => {
    if (publica || estado) return
    Promise.all([getYo(), getEstado(), getMapa(), getConfirmado()])
      .then(([u, e, m, c]) => { if (u.rol === 'admin') { window.location.replace('/admin'); return } setUsuario(u); setEstado(e); setMapa(m); setEnviado(c.plan) })
      .catch((e) => setError(e.message))
  }, [publica, estado])
  useEffect(() => {
    if (estado && s.firma !== firmaDe(estado)) {
      if (s.firma != null) setAviso(true)   // había una sesión con otro estado de flota
      reiniciar(firmaDe(estado))
    }
  }, [estado, s.firma, reiniciar])

  // Comprobación periódica ligera del estado (cada 5 s y al volver a la ventana)
  useEffect(() => {
    let vivo = true
    const comprobar = () => {
      if (document.hidden || ['/', '/acceso'].includes(window.location.pathname)) return
      getEstado().then((e) => { if (vivo) setEstado((a) => (a && firmaDe(a) === firmaDe(e) && a.flota_de_hoy === e.flota_de_hoy ? a : e)) }).catch(() => {})
      getConfirmado().then((r) => { if (vivo) setEnviado((a) => (a?.confirmado_el === r.plan?.confirmado_el ? a : r.plan)) }).catch(() => {})
    }
    const t = setInterval(comprobar, 5000)
    document.addEventListener('visibilitychange', comprobar)
    window.addEventListener('focus', comprobar)
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', comprobar); window.removeEventListener('focus', comprobar) }
  }, [])

  if (ruta === '/') return <Portada ir={ir} />
  if (ruta === '/acceso') return <Acceso ir={ir} />
  if (error) {
    return (
      <div className="p-10 max-w-[640px]" role="alert">
        <h1 className="text-2xl font-bold">No se puede cargar la planificación</h1>
        <p className="mt-2 mb-5 text-muted">{error}</p>
        <button onClick={() => window.location.reload()} className="h-11 px-5 rounded-full bg-brand text-white font-medium hover:bg-cta-hover">Volver a intentarlo</button>
      </div>
    )
  }
  if (!estado || !mapa || enviado === undefined || s.firma !== firmaDe(estado)) return (
    <div className="min-h-screen app-escala" role="status" aria-label="Cargando">
      <div className="h-[76px] border-b border-border px-10 flex items-center justify-between"><Esqueleto className="h-8 w-40 !rounded-full" /><Esqueleto className="h-10 w-[420px] !rounded-full" /><Esqueleto className="h-10 w-40 !rounded-full" /></div>
      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-12 px-10 pt-8">
        <div><Esqueleto className="h-[64px] w-[420px]" /><Esqueleto className="mt-24 h-[260px]" /><div className="mt-14 grid grid-cols-4 gap-5"><Esqueleto className="h-[120px]" /><Esqueleto className="h-[120px]" /><Esqueleto className="h-[120px]" /><Esqueleto className="h-[120px]" /></div></div>
        <div className="grid gap-5"><Esqueleto className="h-[300px]" /><Esqueleto className="h-[180px]" /></div>
      </div>
    </div>
  )

  const dmDe = (iso) => { const f = new Date(iso + 'T12:00:00'); return `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}` }
  const dm = dmDe(estado.fecha)
  const etiqueta = `${dm} · mañana ${estado.tipo_dia === 'laborable' ? 'laborable' : 'fin de semana'}`
  const nBandeja = s.bandeja.filter(Boolean).length
  const irA = (a) => { if (a === '/limites') setDesde(ruta); ir(a) }
  const destinoPlan = enviado ? '/decidir' : s.elegido != null ? '/decidir' : nBandeja >= 2 ? '/comparar' : '/opciones'   // misma lógica que el botón del portal
  const hechos = [nBandeja > 0, s.bandeja.some((p) => p && p.origen === 'propio'), s.elegido != null || !!enviado, !!enviado]
  const pasos = <Stepper ruta={ruta} ir={ir} puedeComparar={nBandeja >= 2} puedeDecidir={s.elegido != null || !!enviado} hechos={hechos} cerrada={!!enviado} />
  const comunes = { estado, mapa, etiqueta, pasos, ir: irA, usuario, enviado, refrescarEnviado, salir }
  const iniciales = (usuario?.nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
  const hora = (iso) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="min-h-screen app-escala">
      {/* Barra superior: marca a la izquierda, pasos del proceso en el centro y el usuario a la derecha */}
      <header ref={setRanura} className="relative z-50 bg-white/70 backdrop-blur-md text-ink border-b border-border/70 h-[76px] px-10 grid grid-cols-[1fr_auto_1fr] items-center gap-6">
        {planificando ? (
          <button onClick={() => ir('/inicio')} className="justify-self-start inline-flex items-center gap-3 rounded-full h-10 pl-3 pr-5 text-[14px] font-medium hover:bg-surface-2" aria-label="Volver al portal">
            <IconAtras size={18} /> Portal
          </button>
        ) : (
          <a href="/inicio" onClick={(e) => { e.preventDefault(); ir('/inicio') }} aria-label="NexoPatin, ir al inicio" className="justify-self-start inline-flex"><Logo className="text-[21px]" /></a>
        )}
        {planificando ? <div className="w-[620px]">{pasos}</div> : (
          <nav aria-label="Portal" className="flex items-center gap-1">
            {[['/inicio', 'Inicio', '/inicio'], ['/opciones', 'Planificar la noche', destinoPlan], ['/limites', 'Límites', '/limites']].map(([id, t, destino]) => (
              <button key={id} onClick={() => irA(destino)} aria-current={ruta === id ? 'page' : undefined}
                className={`h-10 px-5 rounded-full text-[14.5px] font-medium ${ruta === id ? 'bg-brand text-white' : 'text-ink hover:bg-surface-2'}`}>{t}</button>
            ))}
          </nav>
        )}
        <div className="justify-self-end flex items-center gap-1">
          <button onClick={() => ir('/perfil')} aria-current={ruta === '/perfil' ? 'page' : undefined} title="Perfil"
            className="flex items-center gap-3 rounded-full py-1.5 pl-1.5 pr-4 hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <span className="w-10 h-10 rounded-full bg-brand text-white inline-flex items-center justify-center text-[15px] font-bold shrink-0" aria-hidden="true">{iniciales}</span>
            <span className="text-left leading-tight">
              <span className="block text-[14.5px] font-semibold max-w-[180px] truncate">{usuario.nombre}</span>
              {(ROLES[usuario.rol] || usuario.rol) !== usuario.nombre && <span className="block text-[12.5px] text-muted">{ROLES[usuario.rol] || usuario.rol}</span>}
            </span>
          </button>
          <button onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión"
            className="w-10 h-10 rounded-full inline-flex items-center justify-center text-muted hover:text-ink hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"><IconSalir size={22} /></button>
        </div>
      </header>

      <main className="px-10 pt-8 pb-10">
        <div role="status" aria-live="polite">
          {aviso && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-xl border border-border bg-surface px-4 py-3 text-[14px]">
              <span>El estado de la flota ha cambiado: se han regenerado los planes y se ha vaciado la bandeja.</span>
              <button onClick={() => setAviso(false)} className="font-semibold underline">Entendido</button>
            </div>
          )}
          {enviado && ruta !== '/decidir' && (
            <div className="mb-4 flex items-center justify-between gap-4 rounded-xl bg-brand text-white px-4 py-3 text-[14px]">
              <span><b>La ruta de esta noche ya se envió al equipo</b> ({enviado.etiqueta}, a las {hora(enviado.confirmado_el)}). Ya no se puede cambiar.</span>
              <button onClick={() => ir('/decidir')} className="shrink-0 font-semibold underline underline-offset-4">Ver la ruta enviada</button>
            </div>
          )}
        </div>
        {ruta === '/inicio' && <Inicio {...comunes} />}
        {ruta === '/opciones' && <Opciones {...comunes} />}
        {ruta === '/plan-propio' && <PlanPropio {...comunes} />}
        {ruta === '/comparar' && <Comparar {...comunes} />}
        {ruta === '/decidir' && <Decidir {...comunes} />}
        {ruta === '/perfil' && <Perfil {...comunes} />}
        {ruta === '/limites' && <Limites limites={s.limites} setLimites={(l) => set({ limites: l })} reserva={estado.stock_taller} onVolver={() => ir(desde && desde !== '/limites' ? desde : '/inicio')} />}
      </main>
    </div>
  )
}

export default function App() {
  return <SesionProvider><Aplicacion /></SesionProvider>
}
