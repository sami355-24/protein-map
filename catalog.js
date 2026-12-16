globalThis.catalog=(()=>{
 const origin=[37.5227285,126.9295163]
 function meters({lat,lng}){
  const rad=Math.PI/180,a=origin[0]*rad,b=lat*rad
  return 12742000*Math.asin(Math.sqrt(Math.sin((b-a)/2)**2+Math.cos(a)*Math.cos(b)*Math.sin((lng-origin[1])*rad/2)**2))
 }
 const inside=r=>Number.isFinite(r.lat)&&Number.isFinite(r.lng)&&Math.abs(r.lng)<=180&&Math.abs(r.lat)<=90&&meters(r)<=1000
 const valid=(n,m)=>n?.signature?.[0]===m.name&&n.signature[1]===(m.portion||'')
 function join({restaurants,menus,nutrition}){
  const grouped=new Map(), nutrients=new Map(nutrition.map(n=>[n.menuId,n]))
  for(const m of menus){
   if(!grouped.has(m.restaurantId))grouped.set(m.restaurantId,[])
   grouped.get(m.restaurantId).push(m)
  }
  return restaurants.filter(inside).flatMap(r=>(grouped.get(r.id)||[{}]).map(m=>{
   const n=nutrients.get(m.id)
   return {...r,category:cuisineOf(r,m),restaurantId:r.id,id:m.id||r.id,menu:m.name,price:m.price,kakaoChecked:m.kakaoChecked,priceNote:m.priceNote,portion:m.portion,parts:m.parts,date:m.updatedAt,...(n&&valid(n,m)?{...n,official:n.source==="OFFICIAL",source:r.source}:{})}
  }))
 }
 const query='[out:json][timeout:25];nwr["amenity"~"^(restaurant|fast_food|cafe|ice_cream|bar|pub|food_court)$"](around:1000,'+origin.join(',')+');out center;'
 async function collect(){
  const res=await fetch('https://overpass-api.de/api/interpreter?data='+encodeURIComponent(query),{signal:AbortSignal.timeout(35000)})
  if(!res.ok)throw Error('Overpass '+res.status)
  const out=await res.json()
  if(out.remark)throw Error(out.remark)
  return parsePlaces(out.elements)
 }
 const labels={korean:'한식',chinese:'중식',japanese:'일식',western:'양식',italian:'이탈리아 요리',indian:'인도 요리',thai:'태국 요리',vietnamese:'베트남 요리'}
 function parsePlaces(elements){
  return elements.flatMap(e=>{
   const t=e.tags||{},pos=e.center||e
   const name=[t['name:ko'],t.name,t['name:en'],t['brand:ko'],t.brand,t.operator].find(v=>v?.trim())
   if(!name)return []
   const cuisine=(t.cuisine||'').split(';').map(k=>labels[k.trim()]||k.trim()).filter(Boolean).join(' · ')
   return [{id:e.type+e.id,name:name.trim(),cuisine,lat:pos.lat,lng:pos.lon,source:'https://www.openstreetmap.org/'+e.type+'/'+e.id}]
  }).filter(inside)
 }
 function merge(existing,found){
  const byId=new Map(existing.filter(inside).map(r=>[r.id,r]))
  const byName=new Map()
  const key=r=>r.name.replace(/\s/g,'').toLowerCase()
  function index(r){
   const k=key(r)
   if(!byName.has(k))byName.set(k,[])
   byName.get(k).push(r)
  }
  byId.forEach(index)
  for(const r of found){
   if(!inside(r)||byId.has(r.id))continue
   const matches=byName.get(key(r))||[]
   if(matches.some(x=>Math.hypot((x.lat-r.lat)*111200,(x.lng-r.lng)*88200)<12))continue
   byId.set(r.id,r)
   index(r)
  }
  return [...byId.values()]
 }
 return {origin,meters,inside,valid,join,collect,merge,parsePlaces}
})()

// Search in metres relative to the fixed building, then check the actual radius.
catalog.scanPlaces=async function(search,progress=()=>{},stop=()=>false){
 const [lat,lng]=catalog.origin, dx=1/(111195*Math.cos(lat*Math.PI/180)),dy=1/111195
 const queue=[[-1005,-1005,1005,1005,0]], found=new Map()
 let calls=0,incomplete=0,errors=0
 while(queue.length&&!stop()&&calls<600){
  const [l,b,r,t,depth]=queue.shift()
  if(Math.hypot(Math.max(l,0,-r),Math.max(b,0,-t))>1005)continue
  const rect=[lng+l*dx,lat+b*dy,lng+r*dx,lat+t*dy].join(',')
  const x=(l+r)/2,y=(b+t)/2
  let split=false
  for(let page=1;page<=3;page++){
   if(stop()||calls>=600){incomplete++;break}
   calls++
   progress({calls,count:found.size})
   let result
   try{result=await search(rect,page)}
   catch{incomplete++;errors++;break}
   for(const p of result.places){
    if(!/^\d+$/.test(p.id)||!p.place_name)continue
    const row={id:'kakao-'+p.id,name:p.place_name,address:p.road_address_name||p.address_name||'',cuisine:p.category_name||'',lat:Number(p.y),lng:Number(p.x),source:'https://map.kakao.com/place/'+p.id,live:true}
    if(catalog.inside(row))found.set(row.id,row)
   }
   const crowded=result.total>=45||(page===3&&result.more)
   if(crowded&&depth<7){
    queue.push([l,b,x,y,depth+1],[x,b,r,y,depth+1],[l,y,x,t,depth+1],[x,y,r,t,depth+1])
    split=true
   }
   if(split)break
   if(!result.more||page===3){if(crowded)incomplete++;break}
  }
  if(errors>=3)break
 }
 return {places:[...found.values()],calls,incomplete:incomplete+queue.length,errors}
}

catalog.combinePlaces=function(saved,live){
 const key=r=>r.name.replace(/\s/g,'').toLowerCase()
 const known=new Map(saved.map(r=>[r.id,r]))
 const byName=new Map()
 for(const r of saved){
  if(!byName.has(key(r)))byName.set(key(r),[])
  byName.get(key(r)).push(r)
 }
 const matched=new Set()
 for(const p of live){
  if(known.has(p.id))continue
  const match=byName.get(key(p))?.find(r=>!matched.has(r.id)&&!r.id.startsWith('kakao-')&&
    (Math.hypot((r.lat-p.lat)*111200,(r.lng-p.lng)*88200)<30||
    (r.address&&p.address&&p.address.includes(r.address.split(' ').slice(0,2).join(' ')+' '))))
  if(match){
   matched.add(match.id)
   known.set(match.id,{...match,kakaoLink:match.kakaoLink||p.source})
  }else known.set(p.id,p)
 }
 return [...known.values()]
}

catalog.placeId=function(row){
 const id=row.restaurantId||row.id
 const direct=/^kakao-(\d+)$/.exec(id)?.[1]
 if(direct)return direct
 for(const url of [row.kakaoLink,row.source]){
  const match=/^https?:\/\/(?:map\.kakao\.com\/place\/|place\.map\.kakao\.com\/)(\d+)(?:[/?#]|$)/.exec(url)
  if(match)return match[1]
 }
}
catalog.matchPlace=function(row,results){
 const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·()_-]/g,'')
 const road=s=>s?.match(/[^\s]+(?:로|길)\s*\d+(?:-\d+)?/)?.[0]?.replace(/\s/g,'')
 const matches=results.filter(p=>{
  if(!/^\d+$/.test(p.id)||normalize(row.name)!==normalize(p.place_name))return false
  const a=road(row.address),b=road(p.road_address_name)
  if(a&&b)return a===b
  return Math.hypot((Number(p.y)-row.lat)*111200,(Number(p.x)-row.lng)*88200)<45
 })
 return matches.length===1?matches[0].id:null
}

// Stored category is the restaurant's main cuisine. Prefer explicit dish types for mixed menus.
catalog.categories=['한식','중식','일식','양식','타이','베트남','멕시칸','분식','샐러드','카페·디저트','기타']
const cuisinePatterns=[
 ['타이',/태국|타이음식|팟타이|똠얌|톰양|팟씨유|팟시유|thai/i],
 ['베트남',/베트남|반미|베트남쌀국수|vietnamese/i],
 ['멕시칸',/멕시코|멕시칸|부리또|타코스|mexican/i],
 ['중식',/중식|중국|짜장|탕수육|마라탕|마라샹궈|chinese/i],
 ['일식',/일식|일본|라멘|돈카츠|규동|초밥|스시|소바|이자카야|사시미|일본식|japanese|sushi/i],
 ['분식',/분식|김밥|떡볶이|라볶이/],
 ['카페·디저트',/카페|커피|디저트|베이커리|아메리카노|라떼|마끼아또|카푸치노|밀크티|스무디|에이드|아이스티|젤라또|티라미수|cafe|coffee|dessert/i],
 ['샐러드',/샐러드|샐러디|포케|salad|poke/i],
 ['한식',/한식|국밥|찌개|비빔밥|제육|냉면|삼겹살|설렁탕|백반|한정식|korean/i],
 ['양식',/양식|이탈리아|프랑스|파스타|스파게티|리조또|피자|라자냐|italian|french|western|pizza/i]
]
function cuisineOf(restaurant,menu){
 const match=text=>cuisinePatterns.find(([,pattern])=>pattern.test(text||''))?.[0]
 const base=restaurant.category||match(restaurant.cuisine)||'기타'
 if(menu.category)return menu.category
 if(!menu.name)return base
 if(/세트|셋트|\+/.test(menu.name))return base
 const dish=match(menu.name)
 if(dish==='카페·디저트'||dish==='샐러드'||dish==='타이'||base==='기타'||base==='카페·디저트')return dish||base
 if(base==='한식'&&dish==='일식')return dish
 return base
}
