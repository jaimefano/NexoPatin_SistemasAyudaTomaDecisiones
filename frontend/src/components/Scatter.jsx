import React, { useMemo } from 'react'
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, ReferenceDot } from 'recharts'
import { Tarjeta, Selector } from './ui.jsx'
import { METRICAS, textoTarea, claveTarea } from '../utils.js'

const EJES = ['beneficio', 'perdidos', 'demanda', 'coste', 'bajos', 'tiempo']
const valor = (m, c) => (m === 'tiempo' ? c.tiempo_libre - 360 : METRICAS[m].var(c.delta, c))
const etiq = (m) => (m === 'tiempo' ? 'Tiempo libre del camión (variación, min)' : `${METRICAS[m].nombre} (variación${METRICAS[m].unidadVar ? ', pp' : METRICAS[m].unidad ? ', ' + METRICAS[m].unidad : ''})`)

export default function Dispersion({ candidatas, todas, ejes, setEjes, activa, onSelect, onHover, alto = 300 }) {
  // Un punto por tarea (los camiones que pueden hacerla comparten posición)
  const unicas = useMemo(() => { const v = new Set(); return candidatas.filter((c) => { const k = JSON.stringify(c.tarea); if (v.has(k)) return false; v.add(k); return true }) }, [candidatas])
  const activaC = (todas || candidatas).find((c) => claveTarea(c.camion, c.tarea) === activa)
  const activaK = activaC ? JSON.stringify(activaC.tarea) : null
  const puntos = useMemo(() => unicas.map((c) => ({ x: valor(ejes.x, c), y: valor(ejes.y, c), id: claveTarea(c.camion, c.tarea), c })), [candidatas, ejes])
  const act = puntos.find((p) => p.id === activa)
  const opciones = EJES.map((m) => ({ valor: m, texto: METRICAS[m].nombre.replace(' 3 días', '').replace(' del camión', '') }))
  // Como en el wireframe, el eje de viajes perdidos va con los valores negativos arriba
  const invY = ejes.y === 'perdidos'
  return (
    <Tarjeta className="p-6">
      <h3 className="text-[17px] font-semibold mb-3">Tareas posibles</h3>
      <div className="flex gap-2 mb-2 flex-wrap">
        <Selector plano etiqueta="Eje X" valor={ejes.x} opciones={opciones} onChange={(v) => setEjes({ ...ejes, x: v })} />
        <Selector plano etiqueta="Eje Y" valor={ejes.y} opciones={opciones} onChange={(v) => setEjes({ ...ejes, y: v })} />
      </div>
      <div style={{ height: alto }} role="img" aria-label="Gráfico de dispersión de las tareas posibles">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 14, right: 60, bottom: 22, left: 14 }}>
            <CartesianGrid stroke="#eef4ef" />
            <XAxis type="number" dataKey="x" name={etiq(ejes.x)} tick={{ fontSize: 11, fill: '#9fb2a6' }} stroke="#9fb2a6" label={{ value: etiq(ejes.x) + ' →', position: 'insideBottom', offset: -14, fontSize: 12, fill: '#5b6b63' }} domain={['auto', 'auto']} />
            <YAxis type="number" dataKey="y" name={etiq(ejes.y)} reversed={invY} tick={{ fontSize: 11, fill: '#9fb2a6' }} stroke="#9fb2a6" width={50} label={{ value: etiq(ejes.y).replace(' 3 días', '').replace(/\(variación.*\)/, '(variación)'), angle: -90, position: 'insideLeft', fontSize: 12, fill: '#5b6b63', dx: -4, style: { textAnchor: 'middle' } }} domain={['auto', 'auto']} />
            <ReferenceLine x={0} stroke="#d3ddd5" strokeDasharray="3 3" />
            <ReferenceLine y={0} stroke="#d3ddd5" strokeDasharray="3 3" />
            <ReferenceDot x={0} y={0} r={5} fill="#9fb2a6" stroke="none" label={{ value: 'ruta actual (no hacer nada)', position: 'right', fontSize: 11, fill: '#5b6b63' }} />
            <Tooltip cursor={false} content={({ payload }) => (payload?.length ? (
              <div className="bg-white shadow-float rounded-lg px-3 py-2 text-[12px]">
                <div className="font-semibold">{textoTarea(payload[0].payload.c.tarea)}</div>
              </div>) : null)} />
            <Scatter data={puntos} isAnimationActive={false}
              shape={(p) => (
                <circle cx={p.cx} cy={p.cy} r={JSON.stringify(p.payload.c.tarea) === activaK ? 0 : 6} fill="#ffffff" stroke="#5b6b63" strokeWidth="1.5" style={{ cursor: 'pointer' }}
                  onClick={() => onSelect(p.payload.c)} onMouseEnter={() => onHover(p.payload.c)} onMouseLeave={() => onHover(null)} />
              )} />
            {act && <ReferenceDot x={act.x} y={act.y} r={8} fill="#5b6b63" stroke="#ffffff" strokeWidth={2} label={{ value: 'fila marcada', position: 'top', fontSize: 11, fill: '#5b6b63', fontWeight: 600 }} />}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className="text-[12.5px] text-muted mt-1">Al pasar el ratón por un punto se ve la tarea; un clic en el punto la abre en el mapa. {invY && 'En el eje vertical, más arriba significa menos viajes perdidos. '}No hay ninguna zona marcada como mejor.</p>
    </Tarjeta>
  )
}
