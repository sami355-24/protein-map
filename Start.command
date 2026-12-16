#!/bin/zsh
cd "${0:A:h}"
if ! command -v node >/dev/null; then
  echo 'Node.js 20 이상이 필요합니다.'
  exit 1
fi
if [[ -z "$OPENAI_API_KEY" ]]; then
  read -rs 'OPENAI_API_KEY?OpenAI API 키 (지도만 보면 Enter) > '
  echo
  export OPENAI_API_KEY
fi
if [[ -z "$KAKAO_JS_KEY" ]]; then
  read -rs 'KAKAO_JS_KEY?카카오 JavaScript 키 (건너뛰려면 Enter) > '
  echo
  export KAKAO_JS_KEY
fi
if [[ -n "$KAKAO_JS_KEY" && ! "$KAKAO_JS_KEY" =~ '^[0-9a-fA-F]{32}$' ]]; then
  echo '카카오 JavaScript 키 형식을 확인하세요. 기본 지도로 실행합니다.'
  unset KAKAO_JS_KEY
fi
node scripts/server.mjs
