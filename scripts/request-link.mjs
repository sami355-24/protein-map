import {readFileSync,writeFileSync} from 'node:fs'
const repo=process.env.GITHUB_REPOSITORY
if(!/^[\w.-]+\/[\w.-]+$/.test(repo))throw Error('GitHub 저장소 이름을 확인하세요.')
const template='<!-- 파일명을 지역명-기준점.md에서 실제 지역과 기준점으로 바꾼 뒤 새 브랜치 또는 포크로 PR을 제출해 주세요. -->\n'+readFileSync('requests/README.md','utf8').split('```markdown\n')[1].split('```')[0]
const href='https://github.com/'+repo+'/new/main/requests?filename=지역명-기준점.md&amp;value='+encodeURIComponent(template)
const link=`<a target="_blank" rel="noopener" href="${href}">＋ 지역 추가 요청 (GitHub PR)</a> · <a target="_blank" rel="noopener" href="https://github.com/${repo}/blob/main/requests/EXAMPLE.md">PR 예시</a>`
const file='public/index.html'
writeFileSync(file,readFileSync(file,'utf8').replace('<!-- REGION_REQUEST -->',link))
