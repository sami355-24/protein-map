const $=id=>document.getElementById(id)
const {origin}=catalog
let db={restaurants:[],menus:[],nutrition:[]}
const local=['http://localhost:8787','http://127.0.0.1:8787'].includes(location.origin)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
let map,refreshPins,selected,only=false,nearby=[],livePlaces=[],favorites=new Set()
try{favorites=new Set(JSON.parse(localStorage.savedPlaces||'[]'))}catch{}
const notice=s=>$('notice').textContent=s
const all=()=>catalog.join({...db,restaurants:catalog.combinePlaces(catalog.merge(db.restaurants,nearby),livePlaces)}).map(r=>({...r,distance:Math.round(catalog.meters(r)),ratio:r.priceNote==='2인 총액'||/나눠 먹는|피자 약|회 약|가식부 약|떡 1개|새우 살 약|음료 250ml/.test(r.serving||'')||/세트|셋트|[2-9]인(?!이상)|[2-9]~[2-9]|[2-9]인분/.test(r.menu||'')?null:r.protein*1000/r.price}))
const money=r=>r.price?r.price.toLocaleString('ko-KR')+'원'+(r.priceNote?' ('+r.priceNote+')':''):'가격 미확인'
const known=r=>Number.isFinite(r.protein)
const grams=r=>known(r)?(r.protein===r.high?r.protein:r.protein+'–'+r.high)+'g':'구성 미확인'
const nutrients=r=>known(r)?`<small class="macros">${r.official?'공식':'AI 추정'} · ${esc(r.serving||'1인분')} · 단백질 ${grams(r)} · ${r.kcal} kcal · 탄수 ${r.carbs}g · 지방 ${r.fat}g</small>`:'<small class="macros">구성 확인 필요</small>'
const savedRatings=new Map()
try{for(const [id,value] of Object.entries(JSON.parse(localStorage.kakaoRatings||'{}')))savedRatings.set(id,value)}catch{}
function rating(r,detail=false){
 const manual=savedRatings.has(r.restaurantId)
 const data=manual?savedRatings.get(r.restaurantId):r.kakaoRating
 if(!Number.isFinite(data?.score)||data.score<1||data.score>5)return detail?'<small>카카오맵 별점 미확인</small>':''
 const count=Number.isSafeInteger(data.count)&&data.count>=0?' · 후기 '+data.count.toLocaleString('ko-KR')+'건':''
 const source=manual?'직접 입력':'<a href="'+esc(data.source)+'" target="_blank" rel="noopener">가자고서치 집계</a>'
 return `<span class="rating">★ ${data.score.toFixed(1)} · 카카오맵${count}${manual?' · 내 기록':''}</span>${detail?'<small>'+source+' · '+esc(data.checked)+' 확인</small>':''}`
}
function ratingEditor(r){
 const saved=savedRatings.get(r.restaurantId)
 return `<details class="ratingEditor"><summary>카카오맵 별점 기록</summary>
 <form id="ratingForm"><small>카카오맵에서 확인한 값을 이 브라우저에 저장합니다.</small>
 <label>별점 <input name="score" type="number" min="1" max="5" step="0.1" required value="${esc(saved?.score??'')}"></label>
 <label>후기 수 <input name="count" type="number" min="0" step="1" placeholder="선택" value="${esc(saved?.count??'')}"></label>
 <button>저장</button>${saved?'<button name="remove" formnovalidate>삭제</button>':''}</form></details>`
}
function saveRating(event,id){
 event.preventDefault()
 const form=event.target.elements
 const next=new Map(savedRatings)
 if(event.submitter?.name==='remove')next.delete(id)
 else next.set(id,{score:form.score.valueAsNumber,count:form.count.value===''?null:form.count.valueAsNumber,checked:new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'})})
 try{localStorage.kakaoRatings=JSON.stringify(Object.fromEntries(next))}catch{return notice('브라우저 저장 공간을 확인해 주세요.')}
 savedRatings.clear()
 next.forEach((value,key)=>savedRatings.set(key,value))
 draw()
}
const priceStatus=r=>!r.price?'':r.kakaoChecked?'<small class="priceVerified">카카오맵 가격 확인</small>':'<small>카카오맵 미확인</small>'
const info=r=>`<b>${esc(r.name)}</b> <small>${esc(r.category)+' · '}약 ${r.distance}m</small>${rating(r)}<div class="sub">${esc(r.menu||'메뉴 미확인')}</div><div class="stats"><span>${money(r)} ${priceStatus(r)}</span>${known(r)?'<b>단백질 '+grams(r)+'</b>':''}</div><div class="macroLine">${known(r)?r.kcal+' kcal · 탄수화물 '+r.carbs+'g · 지방 '+r.fat+'g':'구성 확인 필요'}</div>`
const placeURL=id=>'https://map.kakao.com/place/'+id
function placeAnchor(item){
 const id=catalog.placeId(item)
 const href=id?placeURL(id):'https://map.kakao.com/link/search/'+encodeURIComponent(item.name+' 여의도')
 return `<a id="kakaoDetail" target="_blank" rel="noopener" href="${esc(href)}">${id?'카카오맵 상세정보':'카카오맵 검색'}</a>`
}
async function resolveDetail(item){
 if(!map?.lookupPlace||catalog.placeId(item))return
 const link=$('kakaoDetail')
 if(!link)return
 link.textContent='카카오맵 조회 중…'
 const id=await map.lookupPlace(item)
 if(link!==$('kakaoDetail')||selected!==item.id)return
 if(id)link.href=placeURL(id)
 link.textContent=id?'카카오맵 상세정보':'카카오맵 검색'
}
function details(item,rows){
 const neighbors=[...new Map(rows.filter(r=>r.lat===item.lat&&r.lng===item.lng&&r.restaurantId!==item.restaurantId).map(r=>[r.restaurantId,r])).values()]
 const others=neighbors.length?'<div class="neighbors">같은 위치의 다른 식당 '+neighbors.length+'곳 '+neighbors.map(r=>'<button data-id="'+r.id+'">'+esc(r.name)+'</button>').join('')+'</div>':''
 const options=rows.filter(r=>r.restaurantId===item.restaurantId)
 const tabs=options.length>1?'<details open class="choices"><summary>조건에 맞는 메뉴 '+options.length+'개</summary><div class="tabs">'+options.map(r=>`<button data-id="${r.id}" aria-pressed="${r.id===item.id}">${esc(r.menu)} · ${money(r)} ${priceStatus(r)}${nutrients(r)}</button>`).join('')+'</div></details>':''
 const facts=known(item)?`<div class="nutri"><div>단백질<b>${grams(item)}</b></div><div>열량<b>${item.kcal} kcal</b></div><div>탄수화물<b>${item.carbs}g</b></div><div>지방<b>${item.fat}g</b></div></div>
 <small>${item.official?'<a href="'+esc(item.url)+'" target="_blank" rel="noopener">공식 영양정보</a>':'AI 추정'} · ${esc(item.serving||'1인분')} 기준</small>`:'<p>메뉴 구성이나 분량이 불명확해 영양정보를 표시하지 않았습니다.</p>'
 const notes=[item.parts,...(item.basis||'').split(/(?<=\.)\s+/),item.kakaoChecked?'카카오맵 가격 확인 · '+item.kakaoChecked+' · 가격 변동 가능':item.price&&'카카오맵 미확인 · '+(item.date||'기존')+' 등록 가격'].filter(Boolean)
 return `<button id="close" aria-label="닫기">✕</button><b>${esc(item.name)}</b> <small>${item.distance}m</small>${rating(item,true)}
 <div class="sub">${esc(item.address||'심팩빌딩 반경 1km')}</div>${others}${tabs}
 <div class="meal">${esc(item.menu||'메뉴 미확인')} <strong>${money(item)}</strong></div>${facts}
 <ul>${notes.map(n=>'<li>'+esc(n)+'</li>').join('')}</ul>
 <div class="links">${placeAnchor(item)}
 ${item.source&&!catalog.placeId({source:item.source})?'<a target="_blank" rel="noopener" href="'+esc(item.source)+'">매장 정보·메뉴</a>':''}
 ${local&&item.menu?'<button id="extra">메뉴 추가</button>':''}</div>${ratingEditor(item)}`
}
const STEP=1000,LAST=51000
const won=n=>n.toLocaleString('ko-KR')+'원'
let low=0,high=Infinity,bins=[],summary=''
const budgetRows=rows=>rows.filter(r=>r.price?low<=r.price&&r.price<=high:low===0&&high===Infinity)
function distribution(rows){
 const result=Array.from({length:51},(_,i)=>({min:i*STEP+1,max:i===50?Infinity:(i+1)*STEP,count:0,selected:0,stores:new Set()}))
 for(const r of rows){
  if(!r.price)continue
  const b=result[Math.min(50,Math.ceil(r.price/STEP)-1)]
  b.count++
  b.stores.add(r.restaurantId)
  if(r.price>=low&&r.price<=high)b.selected++
 }
 return result
}
function caption(b){
 const span=b.max===Infinity?'5만원 초과':won(b.min)+' ~ '+won(b.max)
 return span+' · '+b.stores.size+'곳 · 메뉴 '+b.count+'개'
}
function syncBudget(){
 const pos=n=>Math.min(n,LAST)
 $('floor').value=low.toLocaleString('ko-KR')
 $('price').value=high===Infinity?'':high.toLocaleString('ko-KR')
 $('lower').value=String(Math.min(50000,Math.floor(low/STEP)*STEP))
 $('upper').value=String(high>50000?LAST:Math.ceil(high/STEP)*STEP)
 $('lower').setAttribute?.('aria-valuetext',won(low))
 $('upper').setAttribute?.('aria-valuetext',high===Infinity?'제한 없음':won(high))
 $('fill').style?.setProperty('left',pos(+$('lower').value)/LAST*100+'%')
 $('fill').style?.setProperty('right',(1-pos(+$('upper').value)/LAST)*100+'%')
 $('lower').classList.toggle('front',+$('upper').value>=50000)
}
function setBudget(a=0,b=Infinity){
 low=a;high=b
 syncBudget()
}
function chart(base,rows){
 bins=distribution(base)
 const peak=Math.max(1,...bins.map(b=>b.count))
 const n=bins.reduce((s,b)=>s+b.selected,0)
 const unknown=base.filter(r=>!r.price).length
 summary=new Set(rows.filter(r=>r.price).map(r=>r.restaurantId)).size+'곳 · 메뉴 '+n.toLocaleString('ko-KR')+'개'+(unknown?' · 가격 미확인 '+unknown+'건 제외':'')
 $('binSummary').textContent=summary
 $('histogram').innerHTML=bins.map((b,i)=>{
  const height=b.count?Math.max(4,b.count/peak*100):0
  const fraction=b.count?100*b.selected/b.count:0
  return `<button type="button" data-bin="${i}" aria-label="${caption(b)}" style="--h:${height}%;--pct:${fraction}%" ${b.count?'':'disabled'}><i></i></button>`
 }).join('')
}
function previewBin(e){
 const index=e.target.closest('[data-bin]')?.dataset.bin
 $('binSummary').textContent=bins[index]?caption(bins[index]):summary
}
$('histogram').onmouseover=$('histogram').onfocusin=previewBin
$('histogram').onmouseleave=$('histogram').onfocusout=()=>{$('binSummary').textContent=summary}
$('histogram').onclick=e=>{
 const b=bins[e.target.closest('[data-bin]')?.dataset.bin]
 if(!b)return
 setBudget(b.min===1?0:b.min,b.max)
 draw()
}
$('clearBudget').onclick=()=>{setBudget();draw()}
let frame
function slide(e){
 const minHandle=e.target.id==='lower'
 const n=+e.target.value
 if(minHandle)low=Math.max(0,Math.min(50000,n,Math.ceil(high/STEP)*STEP-STEP))
 else high=n===LAST?Infinity:Math.max(n,Math.floor(low/STEP)*STEP+STEP)
 syncBudget()
 if(frame)cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>{frame=null;draw()})
}
$('lower').oninput=$('upper').oninput=slide
for(const id of ['floor','price']){
 const input=$(id)
 input.onfocus=()=>{input.value=input.value.replaceAll(',','');input.select()}
 input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
 input.onchange=()=>{
  const digits=input.value.replace(/[^0-9]/g,'')
  const value=Math.min(9999999,Number(digits))
  if(id==='floor')low=Math.min(value,high)
  else high=digits?Math.max(low,value,1):Infinity
  syncBudget()
  draw()
 }
 input.onblur=syncBudget
}
setBudget()

const cuisines=new Set()
function showCuisines(){
 for(const button of $('cuisines').querySelectorAll?.('button')||[]){
  button.setAttribute('aria-pressed',button.dataset.kind==='전체'?!cuisines.size:cuisines.has(button.dataset.kind))
 }
}
$('cuisines').innerHTML=['전체',...catalog.categories].map(kind=>`<button type="button" data-kind="${kind}">${kind}</button>`).join('')
$('cuisines').onclick=e=>{
 const kind=e.target.closest('[data-kind]')?.dataset.kind
 if(!kind)return
 if(kind==='전체')cuisines.clear()
 else if(!cuisines.delete(kind))cuisines.add(kind)
 showCuisines()
 draw()
}
showCuisines()
let byStore=true
let previewRow,previewTimer,previousView
function endPreview(){
 if(previewTimer)clearTimeout(previewTimer)
 previewTimer=null
 if(!previewRow)return
 previewRow=null
 if(previousView)map.setView(previousView.center,previousView.zoom)
 previousView=null
 refreshPins()
}
function previewRestaurant(row){
 previewTimer=null
 if(!map||!row)return
 previewRow=row
 const ll=[row.lat,row.lng],p=map.point(ll),world=$('world')
 if(p.x<125||p.x>world.clientWidth-125||p.y<110||p.y>world.clientHeight-35){
  const {lat,lng}=map.getCenter()
  previousView??={center:[lat,lng],zoom:map.getZoom()}
  map.setView(ll,previousView.zoom)
 }
 refreshPins()
}
function draw(){
 endPreview()
 const key=$('order').value,q=$('query').value.replaceAll(' ','').toLowerCase()
 const base=all().filter(r=>(!$('verifiedOnly').checked||r.kakaoChecked)&&(!cuisines.size||cuisines.has(r.category))&&(!only||favorites.has(r.restaurantId))&&
 (r.protein||0)>=+$('protein').value&&(r.name+r.category+(r.address||'')+(r.cuisine||'')+(r.menu||'')).replaceAll(' ','').toLowerCase().includes(q))
 const rows=budgetRows(base)
 chart(base,rows)
 rows.sort((a,b)=>key==='distance'?a.distance-b.distance:key==='price'?(a.price||Infinity)-(b.price||Infinity):(b[key]||0)-(a[key]||0))
 const item=rows.find(r=>r.id===selected)
 if(!item)selected=null
 const groups=new Map()
 for(const r of rows)if(!groups.has(r.restaurantId)||r.id===selected)groups.set(r.restaurantId,r)
 $('count').textContent=groups.size+'곳 · 메뉴 '+rows.filter(r=>r.menu).length+'개'
 $('saved').classList.toggle('on',only)
 $('saved').textContent=(only?'♥':'♡')+' 저장한 식당 '+favorites.size
 const menuCounts=new Map(),buildings=new Map()
 for(const r of rows)if(r.menu)menuCounts.set(r.restaurantId,(menuCounts.get(r.restaurantId)||0)+1)
 for(const r of groups.values()){
  const key=r.lat+','+r.lng
  const b=buildings.get(key)||{count:0}
  b.count++
  if(!b.row||r===item)b.row=r
  buildings.set(key,b)
 }
 const pins=new Map()
 for(const {row,count} of buildings.values()){row.locationCount=count;pins.set(row.restaurantId,row)}
 $('stores').classList.toggle('on',byStore)
 $('dishes').classList.toggle('on',!byStore)
 const visible=byStore?[...groups.values()]:rows
 $('list').innerHTML=visible.map(r=>`<div class="row ${item===r?'active':''}"><button class="pick" data-id="${r.id}">${info(r)}${byStore?'<small>'+esc(r.address||'')+' · 메뉴 '+(menuCounts.get(r.restaurantId)||0)+'개</small><br>':''}${known(r)?'<small>'+(r.official?'공식 정보':'AI 추정')+' · '+esc(r.serving||'1인분')+(r.ratio==null?' · 주문 단위 확인':' · 1,000원당 '+r.ratio.toFixed(1)+'g')+'</small>':''}</button><button class="heart" data-save="${r.restaurantId}" aria-label="저장">${favorites.has(r.restaurantId)?'♥':'♡'}</button></div>`).join('')||'<p>조건에 맞는 식당이 없어요. 필터를 초기화해 보세요.</p>'
 const list=$('list')
 list.onpointerover=e=>{
  if(e.pointerType==='touch'||!map)return
  const row=e.target.closest('.row')
  if(!row)return endPreview()
  if(row.contains(e.relatedTarget))return
  if(previewTimer)clearTimeout(previewTimer)
  const id=row.querySelector('.pick').dataset.id
  previewTimer=setTimeout(()=>previewRestaurant(visible.find(r=>r.id===id)),150)
 }
 list.onpointerleave=list.onpointercancel=endPreview
 refreshPins=()=>{
  if(!map)return
  if(!previewRow)return renderPins(map,pins,item,choose)
  // Replace the building marker even when another tenant represents it.
  const previewPins=new Map(pins)
  const building=buildings.get(previewRow.lat+','+previewRow.lng)
  previewPins.set(building.row.restaurantId,previewRow)
  renderPins(map,previewPins,previewRow,choose)
 }
 refreshPins()
 $('detail').hidden=!item
 if(!item)$('detail').innerHTML=''
 if(item){
  $('detail').innerHTML=details(item,rows)
  $('ratingForm').onsubmit=e=>saveRating(e,item.restaurantId)
  resolveDetail(item)
  $('detail').scrollTop=0
  const active=$('detail').querySelector?.('.tabs [aria-pressed=true]')
  if(active)active.parentElement.scrollTop=active.offsetTop
 }

}
function focusRestaurant(id){
 if(!map||!id||id!==selected)return
 const r=all().find(row=>row.id===id)
 if(!r)return
 // Measure the visible map after the detail panel has taken its space.
 map.resize()
 map.setView([r.lat,r.lng],Math.max(18,map.getZoom()))
 refreshPins?.()
}
function choose(id){
 selected=id
 draw()
 focusRestaurant(id)
 if(innerWidth<=740)document.querySelector('article').scrollIntoView({block:'start'})
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn)return
 if(btn.dataset.id){
 return choose(btn.dataset.id)
 }
 const id=btn.dataset.save
 if(id){
 if(!favorites.delete(id))favorites.add(id)
 try{localStorage.savedPlaces=JSON.stringify([...favorites]);localStorage.savedNearby=JSON.stringify(nearby.filter(n=>favorites.has(n.id)))}catch{}
 }else switch(btn.id){
 case 'stores':byStore=true;break
 case 'dishes':byStore=false;break
 case 'saved':only=!only;break
 case 'reset':$('verifiedOnly').checked=false;cuisines.clear();showCuisines();setBudget();for(const id of ['protein','order'])$(id).selectedIndex=0;$('query').value='';only=false;selected=null;break
 case 'close':selected=null;break
 case 'gps':selected=null;map?.setView(origin,innerWidth<640?15:16);break
 case 'extra':return edit({...all().find(r=>r.id===selected),menu:'',portion:'',price:null,id:undefined})
 default:return
 }
 draw()
})
for(const id of ['query','protein','order','verifiedOnly'])$(id).oninput=draw
try{nearby=JSON.parse(localStorage.savedNearby||'[]').filter(r=>/^(node|way|relation)\d+$/.test(r.id))}catch{}
if(local){
 $('mapSetup').hidden=false
 $('domain').textContent=location.origin
 $('keyForm').onsubmit=e=>{
  e.preventDefault()
  sessionStorage.setItem('mapJsKey',e.target.querySelector('input').value.trim())
  location.reload()
 }
 $('forgetKey').onclick=()=>{sessionStorage.removeItem('mapJsKey');location.reload()}
}
if(typeof createMap==='function')createMap(origin,notice).then(view=>{
 if(!view)return
 map=view
 if(selected){draw();focusRestaurant(selected)}
 if(map.searchPlaces)$('near').textContent='카카오 1km 식당 찾기'
 map.onMove(()=>refreshPins?.())
 if(window.ResizeObserver)new ResizeObserver(()=>map.resize()).observe($('world'))
 $('add').hidden=!local
 refreshPins?.()
})
let scanning=false,stopScan=false
$('near').onclick=async()=>{
 if(scanning){stopScan=true;return}
 const btn=$('near')
 const useKakao=!!map?.searchPlaces
 scanning=true
 stopScan=false
 btn.disabled=!useKakao
 if(useKakao)btn.textContent='검색 중지'
 notice('심팩빌딩 반경 1km 조회 중…')
 try{
 let message='OpenStreetMap 조회 · 카카오 장소 검색 미연결'
 if(useKakao){
  const result=await catalog.scanPlaces(map.searchPlaces,({calls,count})=>{
   notice('카카오 음식점 검색 중 · '+calls+'회 조회 · 중복 제외 '+count+'곳')
  },()=>stopScan)
  if(result.places.length||(!result.incomplete&&!stopScan))livePlaces=result.places
  const missing=result.errors?' · 요청 오류 '+result.errors+'회':''
  message=(stopScan?'중지':result.incomplete?'일부 구역 미확인':'검색 종료')+' · 카카오 '+result.places.length+'곳 · '+result.calls+'회 조회'+missing
 }else if(local)db=await post('/collect',{})
 else nearby=catalog.merge(nearby,await catalog.collect())
 byStore=true
 notice(message+' · 저장 목록과 함께 표시')
 }catch{notice('식당 조회 실패 · 기존 목록을 유지합니다.')}
 finally{
 scanning=false
 btn.disabled=false
 btn.textContent=map?.searchPlaces?'카카오 1km 식당 찾기':'OSM 1km 식당 찾기'
 }
}
async function init(){
 try{
 const keys=['restaurants','menus','nutrition']
 db=Object.fromEntries(await Promise.all(keys.map(async key=>{
 const res=await fetch('data/'+key+'.json')
 if(!res.ok)throw Error()
 return [key,await res.json()]
 })))
 draw()
 $('near').disabled=false
 }catch{notice('데이터 로드 실패 · Start.command로 실행하거나 GitHub Pages에서 열어 주세요.')}
}
init()
let target,draft
function edit(r){
 if(r.official&&r.menu)return notice('공식 영양정보가 등록된 메뉴입니다.')
 if(!catalog.inside(r))return notice('심팩빌딩에서 1km 이내로 지도를 이동하세요.')
 target=r
 $('restaurant').readOnly=!!r.restaurantId
 draft=null
 $('restaurant').value=r.name||''
 $('dish').value=r.menu||''
 $('cost').value=r.price||''
 $('portion').value=r.portion||''; $('result').textContent=''
 $('approve').hidden=true
 $('editor').showModal()
}
$('add').onclick=()=>{const {lat,lng}=map.getCenter();edit({lat,lng})}
$('cancel').onclick=()=>$('editor').close()
$('form').oninput=()=>{draft=null;$('approve').hidden=true;$('result').textContent=''}
async function post(path,body){
 const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const out=await res.json()
 if(!res.ok)throw Error(out.error)
 return out
}
$('form').onsubmit=async e=>{
 e.preventDefault()
 const form=$('form')
 const input={restaurantId:target.restaurantId,id:target.menu?target.id:undefined,lat:target.lat,lng:target.lng,name:$('restaurant').value.trim(),menu:$('dish').value.trim(),price:+$('cost').value,portion:$('portion').value.trim()}
 $('approve').hidden=true
 $('result').textContent='분석 중…'
 for(const el of form.elements)el.disabled=true
 try{
 const r=await post('/analyze',input)
 draft=r
 $('result').textContent='단백질 '+grams(r)+' · 약 '+r.kcal+' kcal\n탄수화물 '+r.carbs+'g · 지방 '+r.fat+'g\n'+r.basis+'\n선택한 메뉴만 저장됩니다.'
 $('approve').hidden=false
 }catch(err){$('result').textContent=err.message}
 finally{for(const el of form.elements)el.disabled=false}
}
$('editor').oncancel=e=>{if($('analyze').disabled)e.preventDefault()}
$('approve').onclick=async()=>{
 if(!draft)return
 $('approve').disabled=true
 try{
 db=await post('/save',{token:draft.token})
 $('editor').close()
 choose(draft.id)
 if(!selected)notice('저장 완료 · 현재 필터에 맞지 않아 목록에서 제외됐습니다.')
 }catch(err){$('result').textContent=err.message}
 finally{$('approve').disabled=false}
}
