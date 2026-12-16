import {readFileSync,writeFileSync} from 'node:fs'

const key=process.env.KAKAO_JS_KEY?.trim()
if(key){
  if(!/^[a-f0-9]{32}$/i.test(key)) throw Error('KAKAO_JS_KEY 형식을 확인하세요.')
  const file='public/maps.js'
  const source=readFileSync(file,'utf8')
  writeFileSync(file,'window.localKakaoKey='+JSON.stringify(key)+';\n'+source)
}else{
  console.log('KAKAO_JS_KEY 미설정 · 기본 지도로 배포합니다.')
}
