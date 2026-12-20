const fs=require('node:fs')
const port=Number(process.argv[2])
const host='127.0.0.1'
const next=require('next')
const app=next({dir:process.cwd(),dev:false,hostname:host,port})
const handle=app.getRequestHandler()
const {sequelize}=require('../../arena-wear-backend/src/db/sequelize')
if(sequelize.config.database!=='arena_mobile_test'||Number(sequelize.config.port)!==3312||sequelize.config.host!=='127.0.0.1'||process.env.STORAGE_DIR!==process.cwd()+'/storage')throw Error('Not a test database')
require('../../arena-wear-backend/src/models')
const orders=require('../../arena-wear-backend/src/services/website/orders.service')
async function call(path='',body){
 const r=await fetch('http://127.0.0.1:'+port+'/api/sync/orders'+path,{method:body?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+process.env.SYNC_KEY,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(6000)})
 if(!r.ok) throw Error('Sync HTTP '+r.status)
 return r.json()
}
async function poll(){
 try{
 const incoming=await call()
 if(incoming.orders.length){
 const {received}=await orders.receiveOrders(incoming.orders)
 await call('/received',{orders:received})
 }
 const changes=await orders.statusChanges()
 if(changes.length){await call('/status',{orders:changes.map(c=>c.update)});await orders.markSent(changes)}
 const [records]=await sequelize.query(`SELECT w.number,w.state,w.total,o.order_number aw,o.status,o.location,i.sku,i.product_name product,i.color,i.size,i.quantity qty,s.reserved,s.on_hand onHand FROM website_orders w LEFT JOIN orders o ON o.id=w.order_id LEFT JOIN order_items i ON i.order_id=o.id LEFT JOIN inventory s ON s.variant_id=i.variant_id AND s.location='Warehouse' ORDER BY w.placed_at DESC,i.position`)
 const rows=[]
 for(const {number,state,total,aw,status,location,...line} of records){
 if(rows.at(-1)?.number!==number)rows.push({number,state,total,aw,status,location,lines:[]})
 if(line.sku)rows.at(-1).lines.push(line)
 }
 fs.writeFileSync('storage/dashboard.tmp',JSON.stringify({rows,at:Date.now()}))
 fs.renameSync('storage/dashboard.tmp','storage/dashboard.json')
 }catch(e){console.error(new Date(),e.message)}
 setTimeout(poll,2500)
}
app.prepare().then(()=>require('http').createServer(handle).listen(port,host,poll))
