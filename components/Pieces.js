'use client'

import { useState } from 'react'

// The pieces on the home page, with a tab for the tops and one for the
// trousers. `cards` is [{ key, part, card }], `tabs` [[part, its name]].
export default function Pieces({ title, tabs, cards, most, children }) {
  const [part, setPart] = useState(null)
  const shown = cards.filter((c) => !part || c.part === part).slice(0, most)
  return (
    <section className="pieces">
      <div className="pieces-top">
        <h2>{title}</h2>
        {tabs.length > 2 && (
          <div className="tabs" role="group" aria-label={title}>
            {tabs.map(([key, name]) => <button key={name} type="button" aria-pressed={key === part} onClick={() => setPart(key)}>{name}</button>)}
          </div>
        )}
      </div>
      <div className="product-grid">{shown.map((c) => c.card)}</div>
      {children}
    </section>
  )
}
