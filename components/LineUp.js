'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'

// The row of people on the home page. Tap one: a yellow circle under them,
// and the pieces they wear with their prices. `people` is
// [{ cut, label, worn: [{ href, name, color, price }] }].
export default function LineUp({ title, label, people }) {
  const row = useRef(null)
  const [on, setOn] = useState(Math.floor((people.length - 1) / 2))

  // Brings the one picked to the middle of the row (not the page).
  function centre(i, behavior) {
    const box = row.current.getBoundingClientRect()
    const one = row.current.children[i].getBoundingClientRect()
    row.current.scrollBy({ left: one.left + one.width / 2 - box.left - box.width / 2, behavior })
  }
  useLayoutEffect(() => { centre(on, 'instant') }, [])

  function choose(i) {
    setOn(i)
    centre(i, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth')
  }

  return (
    <section className="line">
      <h1>{title}</h1>
      <div className="line-row" ref={row} role="group" aria-label={label}>
        {people.map((p, i) => (
          <button key={p.cut.src} type="button" aria-pressed={i === on} aria-label={p.label} style={{ '--r': p.cut.width / p.cut.height }} onClick={() => choose(i)}>
            <Image src={p.cut.src} width={p.cut.width} height={p.cut.height} alt="" sizes="220px" loading="eager" fetchPriority={i === on ? 'high' : undefined} />
          </button>
        ))}
      </div>
      <div className="worn" aria-live="polite">
        {people[on].worn.map((piece) => (
          <Link key={piece.href} href={piece.href}>
            <span>{piece.name}<small>{piece.color}</small></span>
            <b>{piece.price}</b>
          </Link>
        ))}
      </div>
    </section>
  )
}
