const fs=require('fs')
const {GOVERNORATES}=require('../../arena-wear-backend/src/constants/governorates')
const catalog=require('../shopify-preview/catalog.json'),site=require('../shopify-preview/site.json')
site.announcement={ar:'تجربة فقط · استخدم بيانات وهمية · لا شحن ولا دفع',en:'Test only · Use dummy details · No payment or delivery'}
site.shipping=GOVERNORATES.map(({name})=>({name,price:60}))
site.instapay=''
site.open=false
site.trial=true
for(const p of catalog.products)for(const v of p.variants)v.stock=v.stock?20:0
const {Product,Variant,Inventory}=require('../../arena-wear-backend/src/models')
const {sequelize}=require('../../arena-wear-backend/src/db/sequelize')
;(async()=>{
 if(sequelize.config.database!=='arena_mobile_test'||Number(sequelize.config.port)!==3312||sequelize.config.host!=='127.0.0.1')throw Error('Wrong DB')
 await sequelize.transaction(async transaction=>{
 if(await Product.count({transaction}))throw Error('Already populated')
 for(const p of catalog.products){
 const prod=await Product.create({name:p.name.en},{transaction})
 for(const v of p.variants){
 const variant=await Variant.create({productId:prod._id,sku:v.sku,color:v.color,size:v.size,costPrice:0,sellingPrice:v.price},{transaction})
 await Inventory.create({variantId:variant._id,location:'Warehouse',onHand:v.stock,reserved:0},{transaction})
 }
 }
 })
 console.log(await Product.count(),await Inventory.count())
 fs.writeFileSync('storage/catalog.json',JSON.stringify(catalog),{flag:'wx'})
 fs.writeFileSync('storage/site.json',JSON.stringify(site),{flag:'wx'})
})().finally(()=>sequelize.close())
