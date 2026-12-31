'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { FilterIcon, CloseIcon, SearchIcon, ChevronIcon } from './Icons.js'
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

function Group({ title, children }) {
  return (
    <details className="filter-group" name="catalog-filters">
      <summary>{title}<ChevronIcon width={13} height={13} /></summary>
      <div className="filter-options">{children}</div>
    </details>
  )
}

function FilterSections({ place, filters, facets, palette, lang, dict, apply, fixedCollection }) {
  const band = PRICE_BANDS.find((b) => (b.min ?? null) === filters.min && (b.max ?? null) === filters.max)
  return (
    <>
      <Group title={dict.availability}>
        <label className="check">
          <input type="checkbox" checked={filters.inStock} onChange={(e) => apply({ inStock: e.target.checked })} />
          <span>{dict.inStockOnly}</span>
        </label>
      </Group>

      <Group title={dict.price}>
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
      </Group>

      {!fixedCollection && (
        <Group title={dict.collection}>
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
        </Group>
      )}

      <Group title={dict.sizes}>
        <div className="chip-row">
          {facets.sizes.map((s) => (
            <button type="button" key={s} className={`chip${filters.sizes.includes(s) ? ' selected' : ''}`} aria-pressed={filters.sizes.includes(s)}
              onClick={() => apply({ sizes: toggle(filters.sizes, s) })}>
              {s === 'ONE SIZE' ? dict.oneSize : s}
            </button>
          ))}
        </div>
      </Group>

      <Group title={dict.colors}>
        <div className="chip-row">
          {facets.colors.map((c) => (
            <button type="button" key={c} className={`chip chip-color${filters.colors.includes(c) ? ' selected' : ''}`} aria-pressed={filters.colors.includes(c)}
              onClick={() => apply({ colors: toggle(filters.colors, c) })}>
              <span className="swatch-dot" style={{ background: palette[c].hex }} aria-hidden="true" />
              {pick(palette[c].name, lang)}
            </button>
          ))}
        </div>
      </Group>

    </>
  )
}

export default function ShopControls({ basePath, filters, facets, palette, lang, dict, count, fixedCollection = false }) {
  const [apply, pending] = useApply(basePath, filters)
  const dialog = useRef(null)
  const toolbar = useRef(null)
  const [compact, setCompact] = useState(null)
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 749px)')
    const reset = () => setCompact(phone.matches)
    reset()
    phone.addEventListener('change', reset)
    return () => phone.removeEventListener('change', reset)
  }, [])
  const [q, setQ] = useState(filters.q)
  useEffect(() => { setQ(filters.q) }, [filters.q])
  useEffect(() => {
    function dismiss(e) {
      if (e.type === 'keydown' && e.key !== 'Escape') return
      const open = toolbar.current?.querySelector('details[open]')
      if (!open || (e.type !== 'keydown' && open.contains(e.target))) return
      if (e.type === 'keydown') open.querySelector('summary').focus()
      open.open = false
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [])

  const active = filters.sizes.length + filters.colors.length + (filters.min != null || filters.max != null ? 1 : 0)
    + (filters.inStock ? 1 : 0) + (!fixedCollection && filters.collection ? 1 : 0)
  const clear = () => apply({ collection: fixedCollection ? filters.collection : null, sizes: [], colors: [], min: null, max: null, inStock: false })
  const sections = (place) => <FilterSections place={place} filters={filters} facets={facets} palette={palette} lang={lang} dict={dict} apply={apply} fixedCollection={fixedCollection} />

  const sort = (
    <label className="sort-field">
      {dict.sort}<ChevronIcon width={13} height={13} />
      <select aria-label={dict.sort} value={filters.sort} onChange={(e) => apply({ sort: e.target.value })}>
        {Object.entries(dict.sorts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
  )

  return (
    <div className="shop-controls" data-compact={compact ?? undefined} aria-busy={pending}>
      {!fixedCollection && (
        <form className="search-field" role="search" onSubmit={(e) => { e.preventDefault(); apply({ q: q.trim() }) }}>
          <SearchIcon />
          <input id="search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={dict.searchPlaceholder} aria-label={dict.searchLabel} enterKeyHint="search" />
        </form>
      )}
      <div className="shop-toolbar" ref={toolbar}>
        <div className="desktop-filters">
          {sections('toolbar')}
          {active > 0 && <button type="button" className="link-button" onClick={clear}>{dict.clear} ({active})</button>}
        </div>
        <button type="button" className="filter-button" onClick={() => dialog.current.showModal()} aria-haspopup="dialog">
          <FilterIcon width={16} height={16} />{dict.filter}{active ? ` (${active})` : ''}
        </button>
        <span className="shop-count" aria-live="polite">{count === 1 ? dict.countOne : fill(dict.count, { n: count })}</span>
        {sort}
        <div className="density">
          {[false, true].map((small) => (
            <button type="button" key={String(small)} className={small ? 'small' : 'large'}
              aria-label={small ? dict.smallPhotos : dict.bigPhotos} aria-pressed={small === compact} onClick={() => setCompact(small)}>
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <dialog className="drawer filters-drawer" aria-label={dict.filters} ref={dialog}
        onClick={(e) => { if (e.target === dialog.current) dialog.current.close() }}>
        <div className="drawer-content">
          <div className="drawer-head">
            <h2>{dict.filters}</h2>
            <button type="button" className="icon-button" aria-label={dict.close} onClick={() => dialog.current.close()}><CloseIcon /></button>
          </div>
          {sort}
          <div className="drawer-body">{sections('panel')}</div>
          <div className="drawer-foot">
            <button type="button" className="btn btn-outline" onClick={clear} disabled={!active}>{dict.clear}</button>
            <button type="button" className="btn btn-primary" onClick={() => dialog.current.close()}>
              {count === 1 ? dict.showOne : fill(dict.showResults, { n: count })}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  )
}
