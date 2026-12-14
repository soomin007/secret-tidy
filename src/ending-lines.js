// 엔딩 글(ENDINGS의 lines) 가운데 이번 판의 플레이와 맞지 않는 줄을 뺀다. 원문은 그대로 두고 보여 줄 줄만 고른다(오프닝의 SKIP_LINES와 같은 방식).
// 한 엔딩에 이르는 길이 여럿인데 기획서 글은 그 가운데 한 길만 그린 곳이 있다. 보통 엔딩 글은 내 굿즈를 숨긴 판을 그리지만,
// 하나도 잘못 치우지 않고 청소를 덜 끝낸 판도 보통 엔딩에 온다(2026-12-12 사용자 지적). bad2 글은 방이 어지럽고
// 도윤이 물건도 숨긴 판을 그리지만, 둘 가운데 하나만 해당하는 판도 bad2에 온다. 방은 치웠고 도윤이 물건도 두었는데
// 내 물건만 여러 개 숨겨 점수가 낮은 bad2 판에는 2026-12-14에 기획 담당이 보낸 세 줄을 보인다.
// RULES의 starts는 그 엔딩 lines에서 꼭 한 줄의 첫머리다(tools/check.js가 본다). show(f)가 false면 그 줄을 빼고,
// firstSentence가 true면 첫 문장만 남긴다. 규칙은 그 줄이 말하는 사실이 참인 판에서만 줄을 보이게 한다.
// 브라우저 없이 tools/check-scoring.js가 판마다 고른 줄을 확인하므로 p5 함수를 쓰지 않는다.

const EndingLines = {
  RUG_ID: 'i30',   // 캐릭터 원형 러그(내 물건). 진엔딩 글이 호두가 그 위에 있다고 쓴다

  RULES: {
    normal: [
      // 첫 문장(식은땀)은 모든 판에 맞고, 둘째 문장부터는 내 굿즈를 옷장에 쑤셔 넣은 판의 이야기다.
      { starts: '현관문을 연 서아의 이마엔', show: f => f.mineHidden, firstSentence: true },
      { starts: '"어? 서아야, 너 원래 캐릭터 굿즈랑', show: f => f.mineHidden },
      { starts: '"아… 그, 그게! 크리스마스니까', show: f => f.mineHidden },
      { starts: '옷장 문틈 사이로', show: f => f.mineHidden }
    ],
    bad2: [
      // 방이 어지러운 이야기(5~7줄)와 도윤이 물건이 없는 이야기(8줄)를 나누고, 둘을 함께 말하는 4줄은 둘 다 맞을 때만 보인다.
      { starts: '전 남친의 흔적은 기어코', show: f => f.messy && f.currentHidden },
      { starts: '"어… 서아야. 방이 생각보다', show: f => f.messy },
      { starts: '"어?! 아, 그게 아니라', show: f => f.messy },
      { starts: '당황한 서아가 급히 변명을', show: f => f.messy },
      { starts: '"음… 저번에 내가 줬던 것들도', show: f => f.currentHidden },
      // 아래 세 줄은 내 물건만 숨긴 판의 이야기다. 첫 줄이 '말을 잇던 도윤이의 시선이' 바로 뒤에 와야 이어진다.
      { starts: '가끔 사진으로 보여주던', show: f => f.mineHidden && !f.messy && !f.currentHidden },
      { starts: '"……서아야, 방이 왜 이렇게 텅 비었어?', show: f => f.mineHidden && !f.messy && !f.currentHidden },
      { starts: '다급하게 손사래를 치는', show: f => f.mineHidden && !f.messy && !f.currentHidden }
    ],
    true: [
      // 진엔딩은 내 물건 하나까지 숨겨도 온다. 숨긴 것이 원형 러그면 호두가 러그 위에 있다는 둘째 문장이 틀린다.
      { starts: '도윤이가 꽃다발을 내밀며', show: f => !f.rugHidden, firstSentence: true }
    ]
  },

  // 점수 계산 결과(Scoring.compute)에서 글이 말하는 사실을 뽑는다.
  flags(result) {
    return {
      mineHidden: result.hiddenMine.length > 0,
      currentHidden: result.hiddenCurrent.length > 0,
      messy: !result.allClean,
      rugHidden: result.hiddenMine.some(i => i.id === this.RUG_ID)
    };
  },

  // 엔딩 endingId의 lines에서 이번 판(result)에 보여 줄 줄. 원래 줄 객체는 고치지 않고 새 목록을 돌려준다.
  pick(endingId, lines, result) {
    const rules = this.RULES[endingId] || [];
    const f = this.flags(result);
    const out = [];
    for (const l of lines) {
      const rule = rules.find(r => l.text.startsWith(r.starts));
      if (!rule || rule.show(f)) out.push(l);
      else if (rule.firstSentence) out.push(Object.assign({}, l, { text: this.firstSentence(l.text) }));
    }
    return out;
  },

  // '~다. ~다.'에서 첫 문장. 마침표 뒤에 빈칸이 오는 첫 자리에서 자른다.
  firstSentence(text) {
    const i = text.indexOf('. ');
    return i < 0 ? text : text.slice(0, i + 1);
  }
};

if (typeof module !== 'undefined') module.exports = EndingLines;
