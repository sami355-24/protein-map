import '../catalog.js'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
export const root=new URL('../data/',import.meta.url)
export const names=['restaurants','menus','nutrition']
export const read=(dir=root)=>Object.fromEntries(names.map(k=>[k,JSON.parse(readFileSync(new URL(k+'.json',dir),'utf8'))]))
export function write(data,dir=root){
 for(const key of names){
  const tmp=new URL('.'+randomUUID(),dir)
  writeFileSync(tmp,JSON.stringify(data[key],null,2)+'\n')
  renameSync(tmp,new URL(key+'.json',dir))
 }
}
export function put(data,row){
 if(!catalog.inside(row))throw Error('심팩빌딩 반경 1km 이내만 저장할 수 있습니다.')
 const {restaurantId,id,name,lat,lng,menu,price,portion='',date,protein,high,kcal,carbs,fat,basis}=row
 const restaurant=data.restaurants.find(r=>r.id===restaurantId)
 if(!restaurant)data.restaurants.push({id:restaurantId,name,lat,lng})
 const old=data.menus.find(m=>m.id===id)
 if(old&&old.restaurantId!==restaurantId)throw Error('식당 연결 오류')
 const m={id,restaurantId,name:menu,price,portion,updatedAt:date,parts:old?.price===price&&old.name===menu?old.parts||'':''}
 if(old){
  if(old.price!==price||old.name!==menu||old.portion!==portion){
   delete old.kakaoChecked
   delete old.priceNote
  }
  Object.assign(old,m)
 }
 else data.menus.push(m)
 data.nutrition=data.nutrition.filter(n=>n.menuId!==id)
 data.nutrition.push({menuId:id,protein,high,kcal,carbs,fat,basis,source:'AI_ESTIMATED',analyzedAt:date,signature:[menu,portion]})
 return data
}
