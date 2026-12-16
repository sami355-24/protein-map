import {readFileSync,writeFileSync} from 'node:fs'
const repo=process.env.GITHUB_REPOSITORY
if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error('GitHub 저장소 이름을 확인하세요.')
const template='<!-- 파일명을 요청 지역에 맞게 바꿔 주세요. 예시 파일명은 서울-강남역-11번출구.md입니다. 새 브랜치 또는 포크로 PR을 제출해 주세요. -->\n'+readFileSync('requests/README.md','utf8').split('```markdown\n')[1].split('```')[0]
const href='https://github.com/'+repo+'/new/main/requests?filename=지역명-기준점.md&amp;value='+encodeURIComponent(template)
const link=`<a target="_blank" rel="noopener" href="${href}">＋ 지역 추가 요청 (GitHub PR)</a>`
const file='public/index.html'
writeFileSync(file,readFileSync(file,'utf8').replace('<!-- REGION_REQUEST -->',link))
