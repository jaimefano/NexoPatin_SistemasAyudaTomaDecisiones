import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useReactTable, getCoreRowModel, getSortedRowModel } from '@tanstack/react-table'
import { Boton, IconBuscar, IconFiltro, IconAviso, IconOrden, IconCerrar } from './ui.jsx'
import { BarraVar } from './TablaPlanes.jsx'
import { Segmentado } from '../CompararVistas.jsx'
import { METRICAS, ZONAS, claseVar, textoVar, textoTarea, detalleTarea, claveTarea, num } from '../utils.js'

const COLS = ['beneficio', 'perdidos', 'demanda', 'coste', 'bajos', 'tiempo']
const COLS_VAR = ['beneficio', 'perdidos', 'demanda', 'coste', 'bajos']
const VISIBLES = 10
const CABECERA = { beneficio: ['Beneficio', '3 días'], perdidos: ['Viajes perdidos', '3 días'], demanda: ['Demanda', 'atendida'], coste: ['Coste', 'camiones'], bajos: ['Bajos sin', 'cambiar'], tiempo: ['Tiempo libre', 'del camión'] }

export const ordenInicial = (lista) =>
  [...lista].sort((a, b) => ZONAS.indexOf(a.tarea[1]) - ZONAS.indexOf(b.tarea[1]) || (a.tarea[0] === b.tarea[0] ? 0 : a.tarea[0] === 'CAMBIO' ? -1 : 1) || ZONAS.indexOf(a.tarea[2]) - ZONAS.indexOf(b.tarea[2]) || a.camion - b.camion)

// Una fila por tarea: los camiones que pueden hacerla se eligen al añadir
const agrupar = (cands) => {
  const m = new Map()
  cands.forEach((c) => {
    const k = JSON.stringify(c.tarea)
    if (!m.has(k)) m.set(k, { id: k, c, items: [] })
    m.get(k).items.push(c)
  })
  return [...m.values()].map((g) => {
    const t = g.items.map((x) => x.tiempo_libre)
    return { ...g, tmin: Math.min(...t), tmax: Math.max(...t), avisos: [...new Set(g.items.flatMap((x) => x.avisos))] }
  })
}

function Opcion({ activo, onClick, children }) {
  return <button type="button" role="radio" aria-checked={activo} onClick={onClick} className={`h-9 rounded-full px-4 text-[13px] font-medium ${activo ? 'bg-brand text-white' : 'bg-surface-2 text-ink hover:bg-border'}`}>{children}</button>
}

function PanelFiltrosTareas({ filtros, setFiltros, onCerrar }) {
  const ref = useRef(null)
  useEffect(() => {
    const fuera = (e) => ref.current && !ref.current.contains(e.target) && !e.target.closest?.('[data-boton-filtros]') && onCerrar()
    const tecla = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('mousedown', fuera)
    window.addEventListener('keydown', tecla)
    return () => { document.removeEventListener('mousedown', fuera); window.removeEventListener('keydown', tecla) }
  }, [onCerrar])
  const grupo = (titulo, clave, opciones) => (
    <div>
      <div className="mb-2 text-[12px] font-semibold uppercase tracking-[.06em] text-muted">{titulo}</div>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={titulo}>{opciones.map(([v, t]) => <Opcion key={v} activo={filtros[clave] === v} onClick={() => setFiltros({ [clave]: v })}>{t}</Opcion>)}</div>
    </div>
  )
  return (
    <div ref={ref} role="dialog" aria-label="Filtros de tareas" className="absolute left-0 top-12 z-20 grid w-[420px] gap-5 panel rounded-2xl p-5 shadow-[0_12px_40px_rgba(0,0,0,.15)]">
      {grupo('Tipo de tarea', 'tipo', [['Todos', 'Todas'], ['CAMBIO', 'Cambio'], ['REUBICAR', 'Reubicar']])}
      {grupo('Zona', 'zona', [['Todas', 'Todas'], ...ZONAS.map((z) => [z, z])])}
      {grupo('Camión', 'camion', [['Todos', 'Todos'], ...[1, 2, 3, 4].map((c) => [String(c), String(c)])])}
      <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px]">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-black" checked={filtros.incumplen} onChange={(e) => setFiltros({ incumplen: e.target.checked })} />
        <span><b className="block">Incluir tareas que superan un límite</b><span className="text-muted">Los límites avisan, no bloquean. Quita la casilla para ocultarlas.</span></span>
      </label>
      <div className="flex justify-end"><Boton onClick={onCerrar}>Cerrar</Boton></div>
    </div>
  )
}

export default function Tabla({ base, candidatas, filtros, setFiltros, activa, onHover, onSelect, onAnadir, compact, cargando, mostrarAnadirPropia, onAnadirPropia, vista = 'lista', setVista, renderGrafico }) {
  const [verTodas, setVerTodas] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const filtradas = useMemo(() => agrupar(candidatas.filter((c) => {
    const t = c.tarea
    if (filtros.q && !(textoTarea(t) + ' ' + (detalleTarea(t) || '')).toLowerCase().includes(filtros.q.toLowerCase())) return false
    if (filtros.tipo !== 'Todos' && t[0] !== filtros.tipo) return false
    if (filtros.zona !== 'Todas' && !(t[1] === filtros.zona || (t[0] === 'REUBICAR' && t[2] === filtros.zona))) return false
    if (filtros.camion !== 'Todos' && String(c.camion) !== filtros.camion) return false
    if (!filtros.incumplen && c.avisos.length) return false
    return true
  })), [candidatas, filtros])
  const total = useMemo(() => agrupar(candidatas).length, [candidatas])

  const valorCol = (g, m) => (m === 'tiempo' ? g.tmax : METRICAS[m].var(g.c.delta, g.c))
  const columns = useMemo(() => COLS.map((m) => ({ id: m, header: METRICAS[m].nombre, accessorFn: (g) => valorCol(g, m), sortUndefined: 'last' })), [])
  const [sorting, setSorting] = useState([])
  const table = useReactTable({ data: filtradas, columns, state: { sorting }, onSortingChange: setSorting, getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), enableSortingRemoval: true })
  const filas = table.getRowModel().rows
  const mostrar = verTodas ? filas : filas.slice(0, VISIBLES)
  const resto = filas.length - mostrar.length
  const tope = useMemo(() => Object.fromEntries(COLS_VAR.map((m) => [m, Math.max(1e-9, ...filtradas.map((g) => Math.abs(valorCol(g, m) || 0)))])), [filtradas])

  const activos = [
    filtros.tipo !== 'Todos' && ['tipo', filtros.tipo === 'CAMBIO' ? 'Cambio' : 'Reubicar', { tipo: 'Todos' }],
    filtros.zona !== 'Todas' && ['zona', `Zona: ${filtros.zona}`, { zona: 'Todas' }],
    filtros.camion !== 'Todos' && ['camion', `Camión ${filtros.camion}`, { camion: 'Todos' }],
    !filtros.incumplen && ['incumplen', 'Sin las que superan un límite', { incumplen: true }],
  ].filter(Boolean)

  const cab = (m) => {
    const h = CABECERA[m]
    const s = sorting[0]?.id === m ? (sorting[0].desc ? '↓' : '↑') : null
    return (
      <th key={m} className="text-right font-semibold px-2 py-2 text-[12px] leading-tight align-bottom" aria-sort={s ? (s === '↑' ? 'ascending' : 'descending') : 'none'}>
        <button className="text-right inline-flex items-end gap-0.5 hover:underline" onClick={() => setSorting((o) => (o[0]?.id !== m ? [{ id: m, desc: true }] : o[0].desc ? [{ id: m, desc: false }] : []))}>
          <span className="whitespace-nowrap">{h[0]}<br />{h[1]}</span>
          {s ? <span>{s}</span> : <IconOrden size={11} className="opacity-70" />}
        </button>
      </th>
    )
  }

  return (
    <section aria-label="Tareas posibles">
      <div className="mb-4">
        <h2 className={`font-bold ${compact ? 'text-[20px]' : 'text-[26px] tracking-[-0.01em]'}`}>Elige una tarea y pulsa Añadir</h2>
        <p className="mt-1 text-[14px] text-muted">Tareas posibles: <span className="font-semibold text-ink">{num(filtradas.length)}</span>{filtradas.length !== total && <> de {num(total)}</>}</p>
        {!compact && <p className="mt-1 text-[13.5px] text-muted">Cada cifra es lo que cambia en tu ruta si añades esa tarea. El sistema no marca ninguna tarea como recomendada.</p>}
      </div>
      <div className="relative mb-3 flex flex-wrap items-center gap-3">
        <label className="flex h-11 w-[220px] items-center gap-2 rounded-full bg-white border border-campo hover:border-ink focus-within:border-cta focus-within:ring-2 focus-within:ring-cta/25 px-4 text-[13px]">
          <IconBuscar size={16} className="text-muted" />
          <input className="min-w-0 flex-1 bg-transparent outline-none" placeholder="Buscar tarea..." value={filtros.q} onChange={(e) => setFiltros({ q: e.target.value })} aria-label="Buscar tarea" />
        </label>
        <button type="button" data-boton-filtros onClick={() => setAbierto((o) => !o)} aria-haspopup="dialog" aria-expanded={abierto} className="inline-flex h-11 items-center gap-2 rounded-full bg-surface-2 px-5 text-[14px] font-semibold text-ink hover:bg-border">
          <IconFiltro size={16} /> Filtros{activos.length ? ` · ${activos.length}` : ''}
        </button>
        {abierto && <PanelFiltrosTareas filtros={filtros} setFiltros={setFiltros} onCerrar={() => setAbierto(false)} />}
        {activos.map(([k, t, quitar]) => (
          <span key={k} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-accent-bg pl-4 pr-2 text-[13px] font-medium whitespace-nowrap">
            {t}
            <button type="button" onClick={() => setFiltros(quitar)} aria-label={`Quitar filtro ${t}`} className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/70"><IconCerrar size={13} strokeWidth={2.6} /></button>
          </span>
        ))}
        <div className="ml-auto flex items-center gap-3">
          {mostrarAnadirPropia && <Boton variante="borde" className="!h-11 !px-5 text-[13.5px]" onClick={onAnadirPropia}>+ Añadir tarea propia</Boton>}
          {setVista && <Segmentado valor={vista} onChange={setVista} opciones={[{ valor: 'lista', texto: 'Lista' }, { valor: 'grafico', texto: 'Gráfico' }]} />}
        </div>
      </div>

      {vista === 'grafico' && renderGrafico ? renderGrafico(filtradas.map((g) => g.items).flat()) : (
      <div className={`border-y border-border overflow-auto ${verTodas ? 'max-h-[560px]' : ''} ${cargando ? 'dim' : ''}`}>
        <table className="w-full border-collapse text-[13px]" style={{ minWidth: 900 }}>
          <thead className="sticky top-0 z-[1] bg-surface">
            <tr>
              <th className="min-w-[270px] px-2.5 py-2 text-left align-bottom text-[12px] font-semibold">Tarea posible</th>
              {COLS.map(cab)}
              <th className="w-[130px] px-2 py-2 text-center align-bottom text-[12px] font-semibold leading-tight">Añadir<br />al camión</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-border bg-surface font-semibold">
              <td className="px-2.5 py-2.5">Ruta actual (no hacer nada)</td>
              {COLS.map((m) => {
                const t = m === 'tiempo' ? 360 : METRICAS[m].abs(base)
                return <td key={m} className="whitespace-nowrap px-2 py-2.5 text-right">{num(t, METRICAS[m].d)}{METRICAS[m].unidad ? ' ' + METRICAS[m].unidad : ''}</td>
              })}
              <td />
            </tr>
            {mostrar.map(({ original: g }) => {
              const c = g.c
              const marcada = g.items.some((x) => claveTarea(x.camion, x.tarea) === activa)
              const inc = g.avisos.length > 0
              return (
                <tr key={g.id} tabIndex={0}
                  className={`cursor-pointer border-b border-border ${marcada ? 'bg-accent-bg outline outline-2 -outline-offset-2 outline-accent' : 'hover:bg-surface'} ${inc ? 'italic text-muted-2' : ''}`}
                  onMouseEnter={() => onHover(c)} onMouseLeave={() => onHover(null)} onFocus={() => onHover(c)} onBlur={() => onHover(null)}
                  onClick={() => onSelect(c)} onKeyDown={(e) => { if (e.key === 'Enter') onSelect(c) }}>
                  <td className="px-2.5 py-2">
                    <div className="leading-tight">
                      <div className={inc ? '' : 'font-medium'}>{textoTarea(c.tarea)}</div>
                      {detalleTarea(c.tarea) && <div className="text-[12px] not-italic text-muted-2">{detalleTarea(c.tarea)}</div>}
                      {inc && <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-coral-bg px-1.5 text-[11.5px] font-medium not-italic text-warning-ink"><IconAviso size={12} /> {g.avisos.join(' · ')}</div>}
                    </div>
                  </td>
                  {COLS.map((m) => {
                    if (m === 'tiempo') return <td key={m} className={`whitespace-nowrap px-2 py-2 text-right ${inc ? '' : 'text-muted'}`}>{g.tmin === g.tmax ? `${num(g.tmax)} min` : `${num(g.tmin)}–${num(g.tmax)} min`}</td>
                    const v = valorCol(g, m)
                    return (
                      <td key={m} className={`whitespace-nowrap px-2 py-2 text-right font-semibold ${inc ? '' : claseVar(m, v)}`}>
                        {textoVar(m, v)}
                        <BarraVar m={m} v={v} tope={tope[m]} />
                      </td>
                    )
                  })}
                  <td className="px-2 py-1 text-center not-italic">
                    <div className="inline-flex gap-1.5" role="group" aria-label="Añadir al camión">
                      {g.items.map((x) => (
                        <button key={x.camion} type="button" title={`Añadir al camión ${x.camion} · le quedarían ${num(x.tiempo_libre)} min libres`} aria-label={`Añadir al camión ${x.camion}, le quedarían ${num(x.tiempo_libre)} minutos libres`}
                          onMouseEnter={(e) => { e.stopPropagation(); onHover(x) }} onMouseLeave={() => onHover(c)}
                          onClick={(e) => { e.stopPropagation(); onAnadir(x) }}
                          className="inline-flex h-9 min-w-9 items-center justify-center rounded-full border border-border-strong bg-white px-2.5 text-[14px] font-semibold text-ink hover:bg-brand hover:text-white">{x.camion}</button>
                      ))}
                    </div>
                  </td>
                </tr>
              )
            })}
            {mostrar.length === 0 && (
              <tr><td colSpan={8} className="py-6 text-center text-muted">
                {candidatas.length === 0 ? 'No quedan tareas posibles: sin tiempo de camión, stock o bajos.' : 'Ninguna tarea cumple los filtros.'}
              </td></tr>
            )}
            {resto > 0 && (
              <tr><td colSpan={8} className="bg-surface py-2.5 text-center text-muted"><button className="hover:underline" onClick={() => setVerTodas(true)}>… {resto} tareas posibles más</button></td></tr>
            )}
          </tbody>
        </table>
      </div>
      )}
    </section>
  )
}
