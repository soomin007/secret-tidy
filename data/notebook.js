// [수첩] 창의 글이다(src/overlays/notebook.js). 서아가 적어 둔 메모처럼 짧은 명사형이나 반말 끝맺음으로 쓴다.
// 규칙 줄의 {FLASHBACK_SEC}은 설정값으로 바꾸고, when이 있는 줄은 그 설정이 켜져 있을 때만 보인다.
// 사람 줄에는 기획 글(data/content.js)에 나오는 사실만 쓰고, 물건 하나의 분류를 곧바로 알려 주는 사실은 넣지 않는다.
// 도윤: i07, i10 메모의 '100일도 안 됐으니'. 차태오: i01 메모의 '올여름 헤어지는'.

const NOTEBOOK = {
  title: '수첩',
  rulesTitle: '규칙',
  rules: [
    { text: '전 남친 물건이 하나라도 보이면 끝' },
    { text: '전 남친 물건은 숨김 장소나 오른쪽 아래 휴지통에' },
    { text: '도윤이 물건은 그대로 두기. 숨기면 서운해함' },
    { text: '내 물건도 그대로 두기. 숨기면 감점' },
    { text: '쓰레기는 휴지통에, 빨래는 바구니에' },
    { text: '이불은 좌우로 쓸고, 얼룩은 문지르기' },
    { text: '사진을 처음 보면 회상 {FLASHBACK_SEC}초' },
    { text: '통화하는 동안에는 시간이 멈춤', when: 'PAUSE_DURING_CALL' }
  ],
  peopleTitle: '사람',
  people: [
    { name: '도윤', text: '지금 애인. 사귄 지 100일도 안 됨' },
    { name: '차태오', text: '전 남친. 올여름에 헤어짐' }
  ],
  cluesTitle: '메모에서 본 단서',
  cluesEmpty: '아직 읽은 메모 없음',
  cluesMore: '외 {N}개'
};
