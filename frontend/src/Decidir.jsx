import React, { useEffect, useState } from 'react'
import { postComparar, postConfirmar } from './api.js'
import { useSesion } from './store.jsx'
import { Boton, Camion, Cabecera, Tarjeta, IconAtras, IconOk, Recalculando, useLento, Foco } from './components/ui.jsx'
import { MinimapaPlan } from './components/MapView.jsx'
import { Esqueleto } from './components/efectos.jsx'
import { LETRAS, COLOR_PLAN, ZONAS, claseVar, nombrePlan, num, sgn, pasosTarea } from './utils.js'

const FILAS = [
  { nombre: 'Beneficio 3 días', met: 'beneficio', d: 0, u: 'USD', get: (b, m) => b[m].beneficio3 },
  { nombre: 'Beneficio día 1', met: 'beneficio', d: 0, u: 'USD', get: (b, m) => b[m].beneficio1 },
  { nombre: 'Coste de camiones', met: 'coste', d: 0, u: 'USD', get: (b, m) => b[m].coste },
  { nombre: 'Demanda atendida 3 días', met: 'demanda', d: 1, u: '%', du: 'pp', get: (b, m) => b[m].demanda * 100 },
  { nombre: 'Viajes perdidos 3 días', met: 'perdidos', d: 0, u: '', get: (b, m) => b[m].perdidos },
]

const horaDe = (iso) => new Date(iso).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })

// Hojas de ruta de los 4 camiones ({camion: {minutos, tareas: [{tarea}]}})
function HojasDeRuta({ hoja }) {
  return (
    <div className="grid grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((c) => {
        const p = hoja[String(c)] || { minutos: 0, tareas: [] }
        const pasos_ = p.tareas.flatMap((t) => pasosTarea(t.tarea))
        return (
          <Tarjeta key={c} className="px-4 py-3.5 min-h-[200px]">
            <div className="flex items-center gap-2"><Camion n={c} size={22} /><b className="text-[15px]">Camión {c}</b><span className="ml-auto text-[13px] text-muted">{num(p.minutos)} min</span></div>
            {pasos_.length ? (
              <ol className="mt-2.5 space-y-1.5 text-[13px] list-decimal pl-5 marker:text-muted">{pasos_.map((x, i) => <li key={i}>{x}</li>)}</ol>
            ) : <div className="text-muted text-[13px] mt-2.5">sin tareas · 360 min libres</div>}
          </Tarjeta>
        )
      })}
    </div>
  )
}

// La noche ya está cerrada: pantalla de confirmación con la ruta enviada (no se puede cambiar)
function RutaEnviada({ enviado, etiqueta, pasos, ir }) {
  const k = enviado.kpis.esperado
  const dato = (t, v) => <div><dt className="text-[13px] text-muted">{t}</dt><dd className="text-[22px] font-semibold mt-0.5">{v}</dd></div>
  return (
    <div className="pb-6">
      <Cabecera titulo="Ruta enviada" etiqueta={etiqueta}
        extra={<span className="bg-surface-2 text-ink rounded-full px-3.5 py-1.5 text-[13px] font-semibold">{enviado.etiqueta}</span>} />
      <section className="panel rounded-2xl px-10 py-12 mb-6 flex items-center gap-8" role="status">
        <span className="w-24 h-24 rounded-full bg-foco text-sobre-foco flex items-center justify-center shrink-0" aria-hidden="true"><IconOk size={54} strokeWidth={2.4} /></span>
        <div>
          <h2 className="text-[48px] font-bold leading-[1.05] tracking-[-0.02em]">La ruta ha sido enviada al equipo</h2>
          <p className="mt-3 text-[18px] text-muted">{enviado.etiqueta} · noche del {etiqueta.split(' · ')[0]} · enviada a las {horaDe(enviado.confirmado_el)} por {enviado.confirmado_por}. La ruta de esta noche ya no se puede cambiar.</p>
        </div>
      </section>
      <Tarjeta className="px-6 py-5 mb-6">
        <h2 className="text-[17px] font-bold mb-3">Resultado esperado de la ruta</h2>
        <dl className="grid grid-cols-4 gap-6">
          {dato('Beneficio 3 días', `${num(k.beneficio3)} USD`)}
          {dato('Coste de camiones', `${num(k.coste)} USD`)}
          {dato('Demanda atendida 3 días', `${num(k.demanda * 100, 1)} %`)}
          {dato('Viajes perdidos 3 días', num(k.perdidos))}
        </dl>
      </Tarjeta>
      <h2 className="text-[22px] font-bold mb-3">Hoja de ruta de cada camión</h2>
      <HojasDeRuta hoja={enviado.hoja_de_ruta} />
      <div className="mt-6"><Boton onClick={() => ir('/perfil')}>Ver las noches anteriores</Boton></div>
    </div>
  )
}

// Paso 4: Decidir. El jefe ve el resultado del plan elegido, su hoja de ruta por camión, el estado al terminar la noche y confirma.
export default function Decidir({ mapa, estado, etiqueta, pasos, ir, enviado, refrescarEnviado }) {
  const { s } = useSesion()
  const plan = s.elegido != null ? s.bandeja[s.elegido] : null
  const [R, setR] = useState(null)
  const [error, setError] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [conf, setConf] = useState(false)   // confirmación en línea antes de enviar (la noche queda cerrada)
  useEffect(() => {
    if (!conf) return
    const h = setTimeout(() => setConf(false), 8000)
    return () => clearTimeout(h)
  }, [conf])
  const [intro, setIntro] = useState(() => { try { return !sessionStorage.getItem('intro_decidir') } catch { return false } })   // texto introductorio (una vez por sesión)
  const cerrarIntro = () => { setIntro(false); try { sessionStorage.setItem('intro_decidir', '1') } catch { /* sin almacenamiento */ } }
  useEffect(() => {
    if (!intro) return
    const t = (e) => e.key === 'Escape' && cerrarIntro()
    window.addEventListener('keydown', t)
    return () => window.removeEventListener('keydown', t)
  }, [intro])
  const [cargando, setCargando] = useState(false)
  const [intento, setIntento] = useState(0)
  const clave = plan ? JSON.stringify(plan.ruta) : null

  const lento = useLento(cargando)
  useEffect(() => {
    if (!plan) return
    let vivo = true
    setError(null); setCargando(true)          // el resultado anterior queda atenuado mientras se recalcula
    postComparar([plan.ruta], s.limites).then((r) => { if (vivo) { setR(r); setCargando(false) } }).catch((e) => { if (vivo) { setError(e.message || "Error de red"); setCargando(false) } })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, intento])

  if (enviado) return <RutaEnviada enviado={enviado} etiqueta={etiqueta} pasos={pasos} ir={ir} />
  if (!plan) {
    return (
      <div>
        <Cabecera titulo="Plan elegido" etiqueta={etiqueta} />
        <Tarjeta className="p-10 text-center max-w-[640px] mt-8 mx-auto">
          <div className="text-[18px] font-semibold mb-1">Todavía no has elegido plan</div>
          <p className="text-muted mb-5">Elige uno de los planes de la bandeja en la pantalla Comparar.</p>
          <Boton variante="primario" onClick={() => ir('/comparar')}>Ir a Comparar</Boton>
        </Tarjeta>
      </div>
    )
  }
  if (error) return <div role="alert"><h1 className="text-2xl font-bold">{R ? "No se puede confirmar el plan" : "No se puede calcular el plan"}</h1><p className="mt-2 mb-4 text-muted">{error}</p><Boton variante="primario" onClick={() => { setError(null); if (!R) setIntento((n) => n + 1) }}>Reintentar</Boton></div>

  const nombre = nombrePlan(plan, s.elegido)
  const color = COLOR_PLAN[LETRAS[s.elegido]]
  const r = R?.rutas[0]
  const sinFlota = !estado.flota_de_hoy
  const confirmar = async () => {
    setEnviando(true)
    try {
      await postConfirmar(plan.ruta, nombre)
    } catch (e) { setError(e.message) } finally { setEnviando(false); refrescarEnviado() }   // si ya estaba enviada, se muestra
  }

  return (
    <div className="pb-6">
      <Cabecera titulo="Revisa tu plan y confírmalo" etiqueta={etiqueta}
        subtitulo={<p>Plan elegido: <span className="font-semibold text-ink">{nombre}</span></p>}
        extra={<>
          <Recalculando activo={lento} />
          <button type="button" onClick={() => setIntro(true)} aria-haspopup="dialog" className="inline-flex h-9 items-center gap-2 rounded-full border border-border-strong bg-white pl-1.5 pr-4 text-[13px] font-medium hover:border-brand">
            <span aria-hidden="true" className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white">?</span>Cómo se usa
          </button>
        </>} />

      {/* Barra de confirmación: debajo de la cabecera y encima del contenido */}
      <div className="panel rounded-2xl px-6 py-3 mb-4 flex items-center gap-4">
        <div className="mr-auto">
          <div className="font-semibold text-[15px] inline-flex items-center gap-2.5"><Foco />Vas a ejecutar el {nombre} esta noche</div>
          <div className="text-[13px] text-muted">{sinFlota ? 'Aún no se puede enviar: la flota de esta noche todavía no está cargada.' : 'Al confirmar, la ruta se envía al equipo y la noche queda cerrada: ya no se podrá cambiar.'}</div>
        </div>
        <Boton onClick={() => ir('/comparar')}><IconAtras size={18} /> Volver a comparar</Boton>
        {conf ? (
          <span className="flex items-center gap-3" role="group" aria-label="Confirmar el envío">
            <span className="text-[13px] font-medium">¿Enviar la ruta al equipo? No se podrá cambiar.</span>
            <Boton onClick={() => setConf(false)}>Cancelar</Boton>
            <Boton variante="primario" disabled={!R || enviando || sinFlota || r?.problemas.length > 0} onClick={() => { setConf(false); confirmar() }} autoFocus>{enviando ? 'Enviando…' : 'Sí, enviar'} <IconOk size={18} /></Boton>
          </span>
        ) : (
          <Boton variante="primario" disabled={!R || enviando || sinFlota || r?.problemas.length > 0} onClick={() => setConf(true)}>{enviando ? 'Enviando…' : 'Confirmar y enviar'} <IconOk size={18} /></Boton>
        )}
      </div>
      {!R ? <div role="status" aria-label="Calculando el resultado"><Esqueleto className="h-[300px]" /><Esqueleto className="mt-4 h-[260px]" /></div> : (
        <div className={`grid gap-4 items-start ${cargando ? 'dim' : ''}`} aria-busy={cargando} style={{ gridTemplateColumns: 'minmax(0,1fr) 380px' }}>
          <div>
            <h2 className="text-[22px] font-bold mb-3">Resultado frente a no hacer nada</h2>
            <Tarjeta className="px-4 py-3 mb-6">
              <table className="w-full text-[13px] border-collapse" aria-label="Resultado del plan frente a no hacer nada">
                <thead className="bg-surface">
                  <tr>
                    <th rowSpan={2} className="text-left font-semibold px-3 py-2 align-bottom">Indicador</th>
                    <th colSpan={3} className="text-center font-semibold px-3 pt-2">Escenario esperado</th>
                    <th colSpan={3} className="text-center font-semibold px-3 pt-2">Peor escenario</th>
                  </tr>
                  <tr className="text-[12px]">{['No hacer nada', nombre, 'Variación', 'No hacer nada', nombre, 'Variación'].map((h, i) => <th key={i} className="text-right font-semibold px-3 pb-2 whitespace-nowrap">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {FILAS.map((f) => (
                    <tr key={f.nombre} className="border-b border-border">
                      <th scope="row" className="text-left px-3 py-2 font-semibold">{f.nombre}</th>
                      {['esperado', 'peor'].map((m) => {
                        const a = f.get(R.nada, m), b = f.get(r, m), dif = b - a
                        return (
                          <React.Fragment key={m}>
                            <td className="text-right px-3 text-muted whitespace-nowrap">{num(a, f.d)}{f.u ? ' ' + f.u : ''}</td>
                            <td className="text-right px-3 font-bold whitespace-nowrap">{num(b, f.d)}{f.u ? ' ' + f.u : ''}</td>
                            <td className={`text-right px-3 font-semibold whitespace-nowrap ${claseVar(f.met, dif)}`}>{sgn(dif, f.d)}{f.du ? ' ' + f.du : ''}</td>
                          </React.Fragment>
                        )
                      })}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="text-left px-3 py-2 font-semibold">Bajos sin cambiar / reserva</th>
                    <td className="text-right px-3 text-muted whitespace-nowrap">{num(R.nada.bajos_sin_cambiar)} / {num(R.nada.reserva_taller)}</td>
                    <td className="text-right px-3 font-bold whitespace-nowrap">{num(r.bajos_sin_cambiar)} / {num(r.reserva_taller)}</td>
                    <td className="text-right px-3 font-semibold whitespace-nowrap text-muted">{sgn(r.bajos_sin_cambiar - R.nada.bajos_sin_cambiar)} / {sgn(r.reserva_taller - R.nada.reserva_taller)}</td>
                    <td colSpan={3} className="text-left px-3 text-[12px] text-muted">No depende del escenario</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[12px] text-muted mt-2">El día 1 sale peor porque los camiones cuestan dinero y todavía no se pierden viajes; el beneficio llega los días 2 y 3. El peor escenario es el de demanda más desfavorable.</p>
              {r.avisos.length > 0 && <p className="text-warning-ink text-[13px] font-medium mt-1">⚠ Incumple un límite: {r.avisos.join(' · ')}</p>}
              {r.problemas.length > 0 && <p role="alert" className="text-negative text-[13px] mt-1">{r.problemas.join(' · ')}</p>}
            </Tarjeta>

            <h2 className="text-[22px] font-bold mb-3">Hoja de ruta de cada camión</h2>
            <HojasDeRuta hoja={r.plan} />
          </div>

          <Tarjeta className="px-5 py-4">
            <h2 className="text-[17px] font-bold mb-3">Estado al terminar la noche</h2>
            <MinimapaPlan mapa={mapa} ruta={plan.ruta} color={color} className="w-full h-[300px]" />
            <table className="w-full text-[13px] mt-4 border-collapse">
              <thead className="bg-surface"><tr><th className="text-left font-semibold px-2.5 py-2">Zona</th><th className="text-right font-semibold px-2.5">Cargados</th><th className="text-right font-semibold px-2.5">Bajos</th></tr></thead>
              <tbody>
                {ZONAS.map((z) => (
                  <tr key={z} className="border-b border-border"><td className="px-2.5 py-2 font-semibold">{z}</td><td className="text-right px-2.5">{num(r.flota.zonas[z].cargados)}</td><td className="text-right px-2.5">{num(r.flota.zonas[z].bajos)}</td></tr>
                ))}
                <tr className="bg-surface font-bold"><td className="px-2.5 py-2">Taller</td><td className="text-right px-2.5">{num(r.flota.taller)}</td><td className="text-right px-2.5 text-muted">—</td></tr>
              </tbody>
            </table>
          </Tarjeta>
        </div>
      )}
      {intro && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 p-6" onMouseDown={(e) => e.target === e.currentTarget && cerrarIntro()}>
          <div role="dialog" aria-modal="true" aria-labelledby="titulo-intro-decidir" className="w-full max-w-[640px] rounded-3xl bg-white p-10 shadow-[0_20px_60px_rgba(0,0,0,.35)]">
            <h2 id="titulo-intro-decidir" className="text-[30px] font-bold leading-tight tracking-[-0.02em]">Revisa tu plan antes de enviarlo</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted">Este es el plan que has elegido. Al confirmarlo, la ruta de cada camión se envía al equipo y la noche queda cerrada.</p>
            <ol className="mt-6 grid gap-3">
              {[['Revisa el resultado', 'La tabla compara el plan con no hacer nada, tanto en el escenario esperado como en el peor.'], ['Mira las rutas', 'Cada camión tiene su hoja de ruta, y a la derecha ves cómo queda la flota al terminar la noche.'], ['Confirma y envía', 'Te pediremos una última confirmación. Una vez enviada, la ruta de esta noche no se puede cambiar.']].map(([t, d], i) => (
                <li key={t} className="flex items-start gap-4 rounded-2xl bg-surface px-5 py-4">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-[14px] font-bold text-white">{i + 1}</span>
                  <div><div className="font-semibold">{t}</div><div className="text-[13.5px] leading-snug text-muted">{d}</div></div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex justify-end"><Boton variante="primario" onClick={cerrarIntro} autoFocus>Entendido</Boton></div>
          </div>
        </div>
      )}
    </div>
  )
}
