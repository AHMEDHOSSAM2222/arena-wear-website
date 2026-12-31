'use client'
import {createContext,useContext,useEffect,useState} from 'react'
import Link from 'next/link'

const Saved = createContext(null)
const key = 'arena-saved-v1'

function read(){
  try {
    const ids=JSON.parse(localStorage.getItem(key))
    if(Array.isArray(ids)) return [...new Set(ids.filter(id=>typeof id==='string'))]
  } catch {}
  return []
}

export function SavedProvider({children}){
  const [ids,setIds]=useState(null)
  useEffect(()=>{
    setIds(read())
    function sync(event){if(!event.key || event.key===key) setIds(read())}
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[])
  function toggle(id){
    const next=ids.includes(id)?ids.filter(i=>i!==id):[id,...ids]
    try { localStorage.setItem(key,JSON.stringify(next)) } catch {}
    setIds(next)
  }
  return <Saved.Provider value={{ids,toggle}}>{children}</Saved.Provider>
}

function Heart({filled}){
  return <svg width="21" height="21" viewBox="0 0 24 24" fill={filled?'currentColor':'none'} stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
    <path d="M12 21 3.8 12.8C-2.5 6.4 6.3-1.4 12 5.6 17.7-1.4 26.5 6.4 20.2 12.8Z"/>
  </svg>
}
export function Save({slug,lang,name}){
  const {ids,toggle}=useContext(Saved)
  const saved=!!ids?.includes(slug)
  return <button type="button" className="save" aria-pressed={saved} disabled={!ids}
    aria-label={(lang==='ar'?'حفظ في المفضلة ':'Save to wishlist ')+name}
    onClick={()=>toggle(slug)}><Heart filled={saved}/></button>
}
export function SavedLink({lang}){
  const {ids}=useContext(Saved)
  return <Link href={'/'+lang+'/wishlist'} className="icon-button saved-link" aria-label={lang==='ar'?'المفضلة':'Wishlist'}>
    <Heart filled={ids?.length>0}/></Link>
}

export function SavedGrid({lang,cards}){
  const {ids}=useContext(Saved)
  if(!ids) return <p role="status">…</p>
  const current=ids.filter(id=>Object.hasOwn(cards,id))
  return current.length ? <div className="product-grid">{current.map(id=>cards[id])}</div> :
    <div className="sheet cart-empty">
      <p>{lang==='ar'?'اضغط على القلب عشان تلاقي القطع اللي عجبتك هنا.':'Tap the heart on a piece to save it here.'}</p>
      <Link className="btn btn-primary" href={'/'+lang+'/shop'}>{lang==='ar'?'تسوّق كل القطع':'Shop all'}</Link>
    </div>
}
