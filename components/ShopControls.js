'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FilterIcon, CloseIcon, SearchIcon } from './Icons.js'
import { pick, fill } from '../lib/i18n.js'
import { filtersToQuery, PRICE_BANDS } from '../lib/catalog.js'

// The shop's search, sort and filters. Every change goes into the address
// (so a filtered page can be shared) and the page shows the new results.
// On a phone the filters open in a panel from the side.

function useApply(basePath, filters) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const apply = (change) => {
    const next = { ...filters, ...change }
    const query = filtersToQuery(next)
    startTransition(() => router.replace(query ? `${basePath}?${query}` : basePath, { scroll: false }))
  }
  return [apply, pending]
}

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

// `place` keeps the radio groups of the two copies (side and panel) apart.
function FilterSections({ place, filters, facets, palette, lang, dict, apply, fixedCollection }) {
  const band = PRICE_BANDS.find((b) => (b.min ?? null) === filters.min && (b.max ?? null) === filters.max)
  return (
    <>
      {!fixedCollection && (
        <fieldset className="filter-group">
          <legend>{dict.collection}</legend>
          <label className="check">
            <input type="radio" name={`${place}-collection`} checked={!filters.collection} onChange={() => apply({ collection: null })} />
            <span>{dict.allCollections}</span>
          </label>
          {facets.collections.map((c) => (
            <label className="check" key={c.slug}>
              <input type="radio" name={`${place}-collection`} checked={filters.collection === c.slug} onChange={() => apply({ collection: c.slug })} />
              <span>{pick(c.name, lang)}</span>
              <span className="check-count">{c.count}</span>
            </label>
          ))}
        </fieldset>
      )}

      <fieldset className="filter-group">
        <legend>{dict.sizes}</legend>
        <div className="chip-row">
          {facets.sizes.map((s) => (
            <button type="button" key={s} className={`chip${filters.sizes.includes(s) ? ' selected' : ''}`} aria-pressed={filters.sizes.includes(s)}
              onClick={() => apply({ sizes: toggle(filters.sizes, s) })}>
              {s === 'ONE SIZE' ? dict.oneSize : s}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>{dict.colors}</legend>
        <div className="chip-row">
          {facets.colors.map((c) => (
            <button type="button" key={c} className={`chip chip-color${filters.colors.includes(c) ? ' selected' : ''}`} aria-pressed={filters.colors.includes(c)}
              onClick={() => apply({ colors: toggle(filters.colors, c) })}>
              <span className="swatch-dot" style={{ background: palette[c].hex }} aria-hidden="true" />
              {pick(palette[c].name, lang)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="filter-group">
        <legend>{dict.price}</legend>
        <label className="check">
          <input type="radio" name={`${place}-price`} checked={filters.min == null && filters.max == null} onChange={() => apply({ min: null, max: null })} />
          <span>{dict.priceAny}</span>
        </label>
        {PRICE_BANDS.map((b) => (
          <label className="check" key={b.key}>
            <input type="radio" name={`${place}-price`} checked={band?.key === b.key} onChange={() => apply({ min: b.min ?? null, max: b.max ?? null })} />
            <span>{dict.priceBands[b.key]}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="filter-group">
        <label className="check">
          <input type="checkbox" checked={filters.inStock} onChange={(e) => apply({ inStock: e.target.checked })} />
          <span>{dict.inStockOnly}</span>
        </label>
      </fieldset>
    </>
  )
}

export default function ShopControls({ basePath, filters, facets, palette, lang, dict, count, fixedCollection = false }) {
  const [apply, pending] = useApply(basePath, filters)
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState(filters.q)
  useEffect(() => { setQ(filters.q) }, [filters.q])
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('no-scroll') }
  }, [open])

  const active = filters.sizes.length + filters.colors.length + (filters.min != null || filters.max != null ? 1 : 0)
    + (filters.inStock ? 1 : 0) + (!fixedCollection && filters.collection ? 1 : 0)
  const clear = () => apply({ collection: fixedCollection ? filters.collection : null, sizes: [], colors: [], min: null, max: null, inStock: false })
  const sections = (place) => <FilterSections place={place} filters={filters} facets={facets} palette={palette} lang={lang} dict={dict} apply={apply} fixedCollection={fixedCollection} />

  return (
    <div className={`shop-controls${pending ? ' pending' : ''}`}>
      <div className="shop-toolbar">
        <form className="search-field" role="search" onSubmit={(e) => { e.preventDefault(); apply({ q: q.trim() }) }}>
          <SearchIcon />
          <input id="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={dict.searchPlaceholder} aria-label={dict.searchLabel} enterKeyHint="search" />
        </form>
        <button type="button" className="btn btn-outline filter-button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls="filters-panel">
          <FilterIcon /> {dict.filter}{active ? ` (${active})` : ''}
        </button>
        <label className="sort-field">
          <span className="sort-label">{dict.sort}</span>
          <select value={filters.sort} onChange={(e) => apply({ sort: e.target.value })}>
            {Object.entries(dict.sorts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      </div>

      {/* Wide screens: the filters beside the products. */}
      <aside className="filters-side" aria-label={dict.filters}>
        {sections('side')}
        {active > 0 && <button type="button" className="link-button" onClick={clear}>{dict.clear}</button>}
      </aside>

      {/* Phones: the same filters in a panel. */}
      <div className={`drawer-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <div id="filters-panel" className={`drawer drawer-end filters-drawer${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={dict.filters} aria-hidden={!open} inert={!open}>
        <div className="drawer-head">
          <span className="drawer-title">{dict.filters}</span>
          <button type="button" className="icon-button" aria-label={dict.close} onClick={() => setOpen(false)}><CloseIcon /></button>
        </div>
        <div className="drawer-body">{sections('panel')}</div>
        <div className="drawer-foot">
          <button type="button" className="btn btn-outline" onClick={clear} disabled={!active}>{dict.clear}</button>
          <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
            {count === 1 ? dict.showOne : fill(dict.showResults, { n: count })}
          </button>
        </div>
      </div>
    </div>
  )
}
