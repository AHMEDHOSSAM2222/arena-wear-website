'use client'

import { useRef, useState } from 'react'
import { LIMITS, SIZES, aboveRange, figure, heightLine, recommend } from '../lib/size-finder.js'
import { fill } from '../lib/i18n.js'
import { CloseIcon } from './Icons.js'

function Illustration({ shape }) {
  return (
    <svg viewBox="0 0 240 420" aria-hidden="true" dir="ltr" fill="#cec7bf">
      {[150, 160, 170, 180, 190, 200].map((cm) => (
        <g key={cm} transform={`translate(5 ${heightLine(cm)})`}>
          <path d="M5 0H12" stroke="currentColor" strokeWidth=".5" />
          <text x="16" y="3" fontSize="9" fill="currentColor">{cm}</text>
        </g>
      ))}
      <path d={`M42 ${shape.top}H98`} stroke="#171717" strokeDasharray="3 3" />
      <ellipse cx="120" cy="405" rx="58" ry="5" fill="#0001" />
      <circle {...shape.head} />
      <path d={shape.body} />
      {shape.arms.map((d, i) => <path key={i} d={d} stroke="#cec7bf" fill="none" strokeLinecap="round" strokeWidth={shape.arm} />)}
      <path d={shape.garment} fill="#131313" />
      <text x={shape.label.x} y={shape.label.y} textAnchor="middle" fill="white" fontWeight="700" letterSpacing="1" fontSize={shape.label.size}>ARENA</text>
    </svg>
  )
}

export default function SizeFinder({ dict: d, variants, onChoose }) {
  const dialog = useRef(null)
  const [height, setHeight] = useState(LIMITS.height[2])
  const [weight, setWeight] = useState(LIMITS.weight[2])
  const [oversized, setOversized] = useState(false)
  const [trying, setTrying] = useState(null)
  const regular = recommend(height, weight)
  const suggested = Math.min(regular + Number(oversized), SIZES.length - 1)
  const shown = trying ?? suggested
  const size = SIZES[shown]
  const available = variants.some((v) => v.size === size && v.stock > 0)
  const shape = figure(height, weight, shown, regular)
  const offset = (i) => Math.max(-2, i - regular)
  const note = aboveRange(height, weight) ? d.above : !oversized ? d.based
    : regular === suggested ? d.largest : fill(d.sizeUp, { size: SIZES[regular] })

  function slider(key, value, unit, change) {
    const [min, max] = LIMITS[key]
    return (
      <label>
        <span>{d[key]} <strong>{value} {unit}</strong></span>
        <input type="range" min={min} max={max} value={value} aria-label={d[key]} aria-valuetext={`${value} ${unit}`}
          onChange={(e) => { change(e.target.valueAsNumber); setTrying(null) }} />
      </label>
    )
  }

  return (
    <>
      <button className="text-link find-size" type="button" onClick={() => dialog.current.showModal()}>{d.open}</button>
      <dialog className="finder" ref={dialog} aria-labelledby="finder-title" onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
        <div className="finder-body">
          <button className="icon-button dismiss" aria-label={d.close} onClick={() => dialog.current.close()}><CloseIcon /></button>
          <figure>
            <Illustration shape={shape} />
            <figcaption>{d.note}</figcaption>
          </figure>
          <div className="finder-controls">
            <h2 id="finder-title">{d.title}</h2>
            <p>{d.intro}</p>
            {slider('height', height, d.cm, setHeight)}
            {slider('weight', weight, d.kg, setWeight)}
            <fieldset>
              <legend>{d.like}</legend>
              <div className="fit-options">
                {[false, true].map((loose) => (
                  <button key={String(loose)} aria-pressed={oversized === loose}
                    onClick={() => { setOversized(loose); setTrying(null) }}>{loose ? d.oversized : d.regular}</button>
                ))}
              </div>
            </fieldset>
            <div className="recommendation" aria-live="polite">
              {d.yourSize} <b>{SIZES[suggested]}</b>
              <p>{note}</p>
            </div>
            <div className="try-sizes">
              {SIZES.map((s, i) => (
                <button key={s} aria-pressed={shown === i} onClick={() => setTrying(i)}>
                  <b>{s}{suggested === i && <sup> ★</sup>}</b>
                  <small>{d.fits[offset(i)]}</small>
                </button>
              ))}
            </div>
            <div className="fit-note" aria-live="polite"><strong>{size}</strong> {d.sits[offset(shown)]} {shape.length && d.sits[shape.length]}</div>
            <button className="btn btn-primary btn-block" disabled={!available} onClick={() => { onChoose(size); dialog.current.close() }}>
              {fill(available ? d.choose : d.soldOut, { size })}
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
