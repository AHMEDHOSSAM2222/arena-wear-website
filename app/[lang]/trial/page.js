import Link from 'next/link'
import { readJson } from '@/lib/storage.js'
import Refresh from './refresh.js'
export const dynamic = 'force-dynamic'
export default async function Trial({params,searchParams}) {
 const {lang}=await params
 const {number}=await searchParams
 const ar=lang==='ar'
 const {rows=[],at=0}=readJson('dashboard.json')||{}
 const matching=rows.filter(r=>!number||r.number===number)
 return <div className="container text-page" style={{maxWidth:740}}>
 <Refresh/>
 <p className="eyebrow" dir="ltr">ARENA / TEST WAREHOUSE</p>
 <h1 className="page-title">{ar?'طلبات النظام التجريبي':'Test orders'}</h1>
 <p>{Date.now()-at>20000?(ar?'في انتظار الاتصال بالسيستم':'Waiting for the system'):(ar?'قراءة مباشرة من نسخة الاختبار كل ٣ ثوانٍ':'Test database · Refreshes every 3 seconds')}</p>
 <div style={{display:'flex',gap:20,marginBottom:20}}>
 <Link className="text-link" href={`/${lang}/shop`}>{ar?'المتجر':'Shop'}</Link>
 {number&&<Link className="text-link" href={`/${lang}/trial`}>{ar?'كل الطلبات':'All orders'}</Link>}
 </div>
 {!matching.length&&<p>{ar?'لسه مفيش طلبات مطابقة. الصفحة بتتحدث تلقائيًا.':'Waiting for matching orders…'}</p>}
 {matching.map(r=><article key={r.number} style={{padding:'20px 16px',background:'#f4f4f1',marginBottom:18}}>
 <h2 dir="ltr" style={{fontSize:22}}>{r.number} → {r.aw||'…'}</h2>
 <p dir="ltr">{r.status||r.state} · {r.location||'—'} · COD</p>
 {r.lines.map(i=><div key={i.sku} style={{borderTop:'1px solid #ccc',paddingBlock:12}}>
 <strong dir="ltr">{i.product} · {i.color} / {i.size} × {i.qty}</strong>
 <p>{ar?'المحجوز حاليًا في المخزن التجريبي':'Currently reserved in test stock'} {i.reserved} / {i.onHand}</p>
 </div>)}
 <strong>{ar?'الإجمالي شامل الشحن':'Total including shipping'} · {r.total} EGP</strong>
 </article>)}
 </div>
}
