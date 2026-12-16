// 카카오 Developers의 JavaScript 키만 입력하세요. 허용 도메인을 먼저 지정하세요.
const KAKAO_JS_KEY = window.localKakaoKey || ''

function loadKakao(key){
 return new Promise((resolve,reject)=>{
  let phase='SDK 다운로드'
  const fail=msg=>{clearTimeout(timer);reject(new Error(msg))}
  const timer=setTimeout(()=>fail(phase+' 시간 초과 · 네트워크와 콘텐츠 차단 설정을 확인하세요.'),20000)
  const script=document.createElement('script')
  script.referrerPolicy='origin'
  script.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+encodeURIComponent(key)+'&autoload=false&libraries=services'
  script.onerror=()=>fail('SDK 다운로드 실패 · 카카오맵 사용 설정, JavaScript 키, 등록 도메인 또는 네트워크를 확인하세요.')
  script.onload=()=>{
   phase='지도 라이브러리 초기화'
   if(!window.kakao?.maps?.load)return fail('SDK 응답에 지도 기능이 없습니다. 사용 설정과 키 유형을 확인하세요.')
   try{window.kakao.maps.load(()=>{clearTimeout(timer);resolve(window.kakao.maps)})}
   catch{fail('지도 라이브러리 초기화 실패')}
  }
  document.head.append(script)
 })
}
function kakaoView(K,center){
 const pos=([lat,lng])=>new K.LatLng(lat,lng)
 const view=new K.Map(document.getElementById('world'),{center:pos(center),level:innerWidth<640?5:4})
 view.addControl(new K.ZoomControl(),K.ControlPosition.RIGHT)
 new K.Circle({map:view,center:pos(center),radius:1000,strokeWeight:2,strokeColor:'#008768',strokeOpacity:.6,fillOpacity:0})
 new K.CustomOverlay({map:view,position:pos(center),content:'<span class="baseMark">심팩빌딩</span>',yAnchor:1.15})
 let pins=[]
 return {
  setView(ll,z){view.setLevel(20-z,{animate:false});view.setCenter(pos(ll))},
  getZoom(){return 20-view.getLevel()},
  getCenter(){const p=view.getCenter();return {lat:p.getLat(),lng:p.getLng()}},
  point(ll){return view.getProjection().containerPointFromCoords(pos(ll))},
  onMove(cb){K.event.addListener(view,'idle',cb)},
  resize(){const p=view.getCenter();view.relayout();view.setCenter(p)},
  clear(){pins.forEach(p=>p.setMap(null));pins=[]},
  pin(ll,button,z){
   pins.push(new K.CustomOverlay({map:view,position:pos(ll),content:button,xAnchor:.5,yAnchor:1,clickable:true,zIndex:z}))
  }
 }
}
function osmView(center,notice){
 const view=L.map('world').setView(center,innerWidth<640?15:16)
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,detectRetina:true,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).on('tileerror',()=>notice('지도 타일 로드 실패 · 인터넷 연결을 확인하세요.')).addTo(view)
 L.circleMarker(center,{radius:8,color:'white',fillColor:'#2267ed',fillOpacity:1}).addTo(view).bindTooltip('심팩빌딩',{permanent:true,direction:'top'})
 L.circle(center,{radius:1000,color:'#118961',weight:2,fillOpacity:0,dashArray:'5 6',interactive:false}).addTo(view)
 const layer=L.layerGroup().addTo(view)
 return {
  setView(ll,z){view.stop();view.setView(ll,z,{animate:false})},getZoom:()=>view.getZoom(),getCenter:()=>view.getCenter(),
  point:ll=>view.latLngToContainerPoint(ll),onMove:cb=>view.on('moveend',cb),
  resize:()=>view.invalidateSize({animate:false,pan:true}),clear:()=>layer.clearLayers(),
  pin(ll,button,z){
   const icon=L.divIcon({className:'marker',iconSize:[0,0],html:button})
   L.marker(ll,{icon,keyboard:false,zIndexOffset:z,interactive:false}).addTo(layer)
  }
 }
}
async function createMap(center,notice){
 const status=document.getElementById('mapStatus')
 let key=KAKAO_JS_KEY.trim()
 try{key=sessionStorage.getItem('mapJsKey')||key}catch{}
 if(key){
  status.textContent='카카오맵 연결 중…'
  let sdk
  try{
   sdk=await loadKakao(key)
   const view=kakaoView(sdk,center)
   if(sdk.services?.Places){view.searchPlaces=kakaoPageSearch(sdk);view.lookupPlace=placeLookup(sdk)}
   status.textContent=view.searchPlaces?'카카오맵 · 음식점 검색 가능':'카카오맵 · 장소 검색 서비스 미연결'
   return view
  }catch(err){
   status.textContent='카카오맵 · '+(sdk?'지도 생성 실패 ('+err.name+')':err.message)+' 현재 주소 '+location.origin+' · 기본 지도 사용 중'
  }
 }else status.textContent='기본 지도 · 카카오 JavaScript 키 미설정'
 if(window.L)return osmView(center,notice)
 notice('지도를 불러오지 못했습니다. 인터넷 연결을 확인하세요.')
}
function renderPins(view,groups,item,choose){
 view.clear()
 const used=[]
 const rows=[...groups.values()].sort((a,b)=>Number(b===item)-Number(a===item)||Number(!!b.price)-Number(!!a.price))
 for(const r of rows){
  const ll=[r.lat,r.lng],p=view.point(ll)
  const active=item===r
  const compact=!active&&(!r.price||used.some(q=>Math.abs(q.x-p.x)<106&&Math.abs(q.y-p.y)<60))
  if(!compact)used.push(p)
  const button=document.createElement('button')
  button.className=compact?'mapDot'+(r.price?' priced':''):'pin'+(active?' active':'')
  button.title=r.name+' · '+money(r)
  button.setAttribute('aria-label',button.title)
  if(r.locationCount>1&&!active){
   button.className='pin buildingPin'
   button.textContent=r.locationCount+'곳'
   button.title='같은 위치의 식당 '+r.locationCount+'곳'
   button.setAttribute('aria-label',button.title)
  }else if(!compact){
   const b=document.createElement('b')
   b.textContent=active?r.name:r.price?grams(r):r.name.slice(0,8)
   button.append(b,money(r))
  }
  button.onclick=e=>{e.stopPropagation();choose(r.id)}
  view.pin(ll,button,active?3000:compact?0:1000)
 }
}

function kakaoPageSearch(K){
 const svc=new K.services.Places()
 const location=new K.LatLng(...catalog.origin)
 return async(rect,page)=>{
  await new Promise(done=>setTimeout(done,150))
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('카카오 장소 검색 시간 초과')),9000)
   svc.categorySearch('FD6',(places,status,pagination)=>{
    clearTimeout(timer)
    if(status===K.services.Status.ZERO_RESULT)return resolve({places:[],total:0,more:false})
    if(status!==K.services.Status.OK||!Array.isArray(places)||!pagination)return reject(Error('장소 검색 실패'))
    resolve({places,total:Number(pagination.totalCount),more:pagination.hasNextPage})
   },{location,rect,page,size:15})
  })
 }
}

function placeLookup(K){
 const service=new K.services.Places()
 const pending=new Map()
 return row=>{
  const key=row.restaurantId
  if(!pending.has(key)){
   const result=new Promise(resolve=>{
    const timeout=setTimeout(()=>resolve(null),6000)
    service.keywordSearch(row.name,(places,status)=>{
     clearTimeout(timeout)
     resolve(status===K.services.Status.OK?catalog.matchPlace(row,places):null)
    },{location:new K.LatLng(row.lat,row.lng),radius:350,size:15})
   }).catch(()=>null)
   pending.set(key,result)
   result.then(id=>{if(!id)pending.delete(key)})
  }
  return pending.get(key)
 }
}
