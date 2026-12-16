import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {tmpdir} from 'node:os'
import vm from 'node:vm'
import {analyze} from './server.mjs'
const x={name:'테스트',menu:'닭구이',portion:'150g',price:11000,lat:37.52,lng:126.929}
const mock=async(url,opts)=>{
 assert.deepEqual(JSON.parse(JSON.parse(opts.body).input),{menu:x.menu,portion:x.portion})
 return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({protein:35,high:45,kcal:400,fat:14,carbs:25,basis:'중량 가정',sufficient:true})}]}]})}
}
await assert.rejects(analyze(x,mock,''),/OPENAI_API_KEY/)
const r=await analyze(x,mock,'test')
import {read,put,write} from './data.mjs'
const dir=mkdtempSync(tmpdir()+'/map-')
const db=read()
for(const a of Object.values(db))assert.equal(new Set(a.map(x=>x.id||x.menuId)).size,a.length)
assert(db.restaurants.every(catalog.inside))
assert(db.menus.every(m=>db.restaurants.some(r=>r.id===m.restaurantId)))
assert(db.nutrition.every(n=>db.menus.some(m=>m.id===n.menuId)))
assert(!catalog.inside({lat:37.532,lng:126.9295163}))
assert(catalog.inside({lat:37.5317,lng:126.9295163}))
await assert.rejects(analyze({...x,lat:37.55},mock,'test'),/1km/)
try{
 const d=pathToFileURL(dir+'/')
 const copy=structuredClone(db)
 put(copy,r)
 put(copy,{...r,id:'second',menu:'새 메뉴'})
 put(copy,{...r,price:12000})
 write(copy,d)
 assert.equal(read(d).menus.length,db.menus.length+2)
 assert.equal(read(d).restaurants.length,db.restaurants.length+1)
 assert(catalog.join(copy).find(m=>m.id===r.id).protein===35)
 copy.menus.find(m=>m.id===r.id).portion='200g'
 assert(!catalog.join(copy).find(m=>m.id===r.id).protein)
}finally{rmSync(dir,{recursive:true})}
const els={}
const ctx={window:{},catalog,fetch:async path=>({ok:true,json:async()=>JSON.parse(readFileSync(path))}),location:{origin:'http://example.test'},innerWidth:1000,document:{addEventListener(){},getElementById:id=>els[id]??={value:({price:9999999,protein:0,query:'',order:'distance'})[id],classList:{toggle(){}}}}}
await vm.runInNewContext(readFileSync('app.js','utf8')+'\n;init()',ctx)
assert.equal((els.list.innerHTML.match(/class="pick"/g)||[]).length,db.restaurants.length)
vm.runInNewContext("byStore=false;choose('ss-plus')",ctx)
assert.match(els.detail.innerHTML,/570 kcal/)
assert.match(els.detail.innerHTML,/약 |279m/)
assert.match(els.detail.innerHTML,/<li>기본 12,000원/)
assert.match(els.detail.innerHTML,/ss-base/)
els.protein.value=50
els.protein.oninput()
assert(!els.list.innerHTML.includes('ss-plus'))
console.log("PASS",db.restaurants.length,db.menus.length)
ctx.document.createElement=()=>({setAttribute(){},append(){}})
vm.runInNewContext(readFileSync('maps.js','utf8'),ctx)
const pins=[]
let clicked
const view={point:()=>({x:50,y:50}),clear:()=>pins.length=0,pin:(_,btn)=>pins.push(btn)}
const rows=new Map(catalog.join(db).map(r=>[r.restaurantId,r]))
ctx.renderPins(view,rows,null,id=>clicked=id)
assert.equal(pins.filter(p=>p.className==='pin').length,1)
pins[1].onclick({stopPropagation(){}})
assert.equal(clicked,[...rows.values()][1].id)
ctx.renderPins(view,rows,[...rows.values()][1],()=>{})
assert.equal(pins[0].className,'pin active')
console.log('PASS marker overlap and selection')
import {server} from './server.mjs'
async function simulate(host,origin){
 const req={headers:{host,origin,'content-type':'application/json'},method:origin?'POST':'GET',url:origin?'/save':'/',setEncoding(){},async *[Symbol.asyncIterator](){yield '{}'}}
 let status
 await server.listeners('request')[0](req,{writeHead(code){status=code},end(){}})
 return status
}
for(const host of ['localhost:8787','127.0.0.1:8787']){
 assert.equal(await simulate(host),200)
 assert.equal(await simulate(host,'http://'+host),400)
 assert.equal(await simulate(host,'https://example.org'),403)
}
assert.equal(await simulate('example.org:8787'),403)
console.log('PASS local hosts')
els.protein.value=0
els.protein.oninput()
assert.match(els.list.innerHTML,/아메리카노/)
assert.match(els.list.innerHTML,/접시만두/)
assert.equal((els.list.innerHTML.match(/class="pick"/g)||[]).length,catalog.join(db).length)
ctx.setTimeout=setTimeout
ctx.clearTimeout=clearTimeout
ctx.document.head={append:s=>s.onerror()}
await assert.rejects(ctx.loadKakao('test'),/다운로드 실패/)
ctx.document.head={append:s=>s.onload()}
await assert.rejects(ctx.loadKakao('test'),/지도 기능/)
ctx.window.kakao={maps:{load:ready=>ready()}}
assert.equal(await ctx.loadKakao('test'),ctx.window.kakao.maps)
console.log('PASS all menu rows, SDK branches')
const cuisines=['korean','chinese','japanese','western','ethiopian','']
const sample=cuisines.map((cuisine,id)=>({type:'node',id,lat:37.5227,lng:126.929,lon:126.929+id*.001,tags:{'name:ko':'같은 상호',cuisine}}))
const collected=catalog.parsePlaces([...sample,{...sample[0],lat:38,id:99}])
assert.deepEqual(collected.map(r=>r.cuisine),['한식','중식','일식','양식','ethiopian',''])
assert.equal(catalog.merge([],collected.concat(collected)).length,6)
els.query.value='일식'
els.query.oninput()
assert.match(els.list.innerHTML,/등심카츠/)
els.query.value=''
els.query.oninput()
vm.runInNewContext("choose('chaal-0')",ctx)
assert.match(els.detail.innerHTML,/카츠8/)
console.log('PASS unrestricted cuisines, same-name branches and shared locations')
const place=(id,x=126.93,y=37.5227)=>({id:String(id),place_name:'테스트 '+id,x,y})
const pages=[]
const scan=await catalog.scanPlaces(async(rect,page)=>{
 pages.push(page)
 if(pages.length===1)return {places:[place(1)],total:80,more:true}
 return page===1?{places:[place(1),place(2)],total:16,more:true}:{places:[place(3),place(4,129)],total:16,more:false}
})
assert.deepEqual(pages,[1,1,2,1,2,1,2,1,2])
assert.deepEqual(scan.places.map(p=>p.id),['kakao-1','kakao-2','kakao-3'])
assert.equal(scan.incomplete,0)
assert.equal(catalog.combinePlaces([{...scan.places[0],id:'saved'}],scan.places).length,3)
const failure=await catalog.scanPlaces(async()=>{throw Error('offline')})
assert(failure.incomplete&&failure.errors)
const halt=await catalog.scanPlaces(async()=>({places:[],total:0}),()=>{},()=>true)
assert.equal(halt.calls,0)
assert(halt.incomplete)
console.log('PASS Kakao split, pages, radius, deduplication, failure and cancellation')
els.query.value=''
vm.runInNewContext('byStore=true;selected=null;setBudget();draw()',ctx)
assert.equal(vm.runInNewContext('bins.reduce((s,b)=>s+b.count,0)',ctx),db.menus.filter(m=>m.price).length)
const original=vm.runInNewContext('bins.map(b=>b.count).join()',ctx)
for(const limit of [10000,12000,15000,20000,50000]){
 els.price.value=String(limit)
 els.price.onchange()
 const expected=db.menus.filter(m=>m.price&&m.price<=limit)
 assert.equal(els.count.textContent,new Set(expected.map(m=>m.restaurantId)).size+'곳 · 메뉴 '+expected.length+'개')
 assert.equal(vm.runInNewContext('bins.map(b=>b.count).join()',ctx),original)
}
els.histogram.onclick({target:{closest:()=>({dataset:{bin:'50'}})}})
assert.equal(vm.runInNewContext('budgetRows(all()).length',ctx),db.menus.filter(m=>m.price>50000).length)
els.clearBudget.onclick()
ctx.requestAnimationFrame=fn=>{fn();return 0}
els.upper.value='15000'
els.upper.oninput({target:{id:'upper',value:'15000'}})
els.lower.oninput({target:{id:'lower',value:'10000'}})
assert.equal(vm.runInNewContext('budgetRows(all()).length',ctx),db.menus.filter(m=>10000<=m.price&&m.price<=15000).length)
els.clearBudget.onclick()
assert.equal(els.price.value,'')
assert.equal(vm.runInNewContext('budgetRows(all()).length===all().length',ctx),true)
console.log('PASS price histogram, distinct restaurants, overflow, sliders and reset')
const beer=db.menus.find(m=>m.name==='하우스 비어')
vm.runInNewContext("setBudget(0,10000);choose("+JSON.stringify(beer.id)+")",ctx)
assert.match(els.detail.innerHTML,/하우스 비어/)
assert.match(els.detail.innerHTML,/마늘 밥/)
assert.doesNotMatch(els.detail.innerHTML,/로스트 치킨|와규 스테이크|27,500원|39,800원/)
assert.doesNotMatch(els.list.innerHTML,/<svg|<img/)
assert.match(els.detail.innerHTML,/단백질.*kcal.*탄수화물.*지방/)
vm.runInNewContext("setBudget(10000,10000);draw()",ctx)
assert.doesNotMatch(els.detail.innerHTML,/마늘 밥/)
assert.match(els.detail.innerHTML,/하우스 비어/)
vm.runInNewContext("setBudget(0,9900);draw()",ctx)
assert(els.detail.hidden)
for(const n of db.nutrition){
 assert([n.protein,n.high,n.carbs,n.fat,n.kcal].every(v=>Number.isFinite(v)&&v>=0))
 assert(n.high>=n.protein)
}
console.log('PASS menu budget, no thumbnails, nutrition fields',db.nutrition.length)
const lunch=db.restaurants.find(r=>r.name==='오영주 도시락')
const samplePlace={id:'123',place_name:'오영주도시락',road_address_name:'서울 영등포구 국제금융로 78'}
assert.equal(catalog.matchPlace(lunch,[samplePlace]),'123')
assert.equal(catalog.matchPlace(lunch,[{...samplePlace,place_name:'열빈'}]),null)
assert.equal(catalog.matchPlace(lunch,[{...samplePlace,road_address_name:'서울 영등포구 국제금융로 780'}]),null)
assert.equal(catalog.matchPlace(lunch,[samplePlace,{...samplePlace,id:'555'}]),null)
assert.match(ctx.placeAnchor({id:'kakao-8538563-0',restaurantId:'kakao-8538563'}),/place\/8538563"/)
assert.match(ctx.placeAnchor(lunch),/link\/search/)
assert.doesNotMatch(ctx.placeAnchor(lunch),/link\/map\//)
console.log('PASS Kakao detail, same building, branch and fallback')
const movements=[]
ctx.testMap={...view,resize(){movements.push('resize')},getZoom:()=>16,setView(point,zoom){movements.push([...point,zoom])}}
vm.runInNewContext("setBudget();map=testMap;choose('ss-plus');choose('chaal-0')",ctx)
const coords=id=>{const r=catalog.join(db).find(x=>x.id===id);return [r.lat,r.lng,18]}
assert.deepEqual(movements,['resize',coords('ss-plus'),'resize',coords('chaal-0')])
assert.equal(pins[0].className,'pin active')
ctx.testMap.getZoom=()=>19
vm.runInNewContext("choose('ss-plus')",ctx)
assert.equal(movements.at(-1)[2],19)
console.log('PASS menu selection recentres after resize and preserves closer zoom')
const selectCuisine=kind=>els.cuisines.onclick({target:{closest:()=>({dataset:{kind}})}})
vm.runInNewContext('map=null;byStore=false;setBudget();draw()',ctx)
selectCuisine('타이')
assert.match(els.list.innerHTML,/란나타이/)
assert.doesNotMatch(els.list.innerHTML,/진주집|차알/)
selectCuisine('중식')
assert.match(els.list.innerHTML,/란나타이/)
assert.match(els.list.innerHTML,/차알/)
vm.runInNewContext('setBudget(0,15000);draw()',ctx)
const eligible=catalog.join(db).filter(r=>['타이','중식'].includes(r.category)&&r.price<=15000)
assert.equal(vm.runInNewContext('bins.reduce((s,b)=>s+b.selected,0)',ctx),eligible.length)
selectCuisine('전체')
assert.equal(vm.runInNewContext('high',ctx),15000)
console.log('PASS multi-cuisine selection, histogram and budget retention')
const rated=catalog.join(db).find(r=>r.name==='너섬칼국수')
assert.match(ctx.rating(rated,true),/4\.3.*23건.*가자고서치/)
assert.equal(ctx.rating({restaurantId:'other'}),'')
ctx.localStorage={}
const ratingEvent={preventDefault(){},target:{elements:{score:{valueAsNumber:4.7},count:{value:''}}}}
ctx.saveRating(ratingEvent,rated.restaurantId)
assert.match(ctx.rating(rated),/4\.7.*내 기록/)
assert.doesNotMatch(ctx.rating(rated),/후기/)
ctx.saveRating({...ratingEvent,submitter:{name:'remove'}},rated.restaurantId)
assert.match(ctx.rating(rated),/4\.3/)
console.log('PASS Kakao rating source, local override and removal')
ctx.clearTimeout=clearTimeout
ctx.testMap.getCenter=()=>({lat:37.52,lng:126.93})
vm.runInNewContext("setBudget();map=testMap;choose('chaal-0')",ctx)
const beforeHover=els.detail.innerHTML
const hoverRow={contains:()=>false,querySelector:()=>({dataset:{id:'ss-plus'}})}
const hoverEvent={pointerType:'mouse',target:{closest:()=>hoverRow}}
els.list.onpointerover(hoverEvent)
await new Promise(resolve=>setTimeout(resolve,190))
assert.match(pins[0].title,/싱싱샐러드/)
assert.equal(els.detail.innerHTML,beforeHover)
els.list.onpointerleave()
assert.match(pins[0].title,/차알/)
assert.deepEqual(movements.at(-1),[37.52,126.93,19])
console.log('PASS hover preview, selection and viewport restoration')
els.verifiedOnly.checked=true
vm.runInNewContext("map=null;selected=null;setBudget();draw()",ctx)
const verified=catalog.join(db).filter(r=>r.kakaoChecked)
assert.ok(verified.length&&verified.every(r=>catalog.placeId(r)&&r.price>0))
assert.equal(vm.runInNewContext('bins.reduce((s,b)=>s+b.selected,0)',ctx),verified.length)
assert.doesNotMatch(els.list.innerHTML,/카카오맵 미확인/)
assert.match(els.list.innerHTML,/카카오맵 가격 확인/)
assert.match(vm.runInNewContext("money({price:27000,priceNote:'2인 총액'})",ctx),/27,000원 .*2인 총액/)
console.log('PASS verified prices and histogram',verified.length)
