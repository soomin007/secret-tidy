// 게임 글자에 쓰는 글꼴 두 가지를 불러온다.
// 제목, 이름표, 단추는 마포구가 만든 마포다카포(손글씨, 굵기 하나)로 쓰고,
// 대사, 선택지, 메모 카드, 사진 글처럼 길게 읽는 글은 함렛(Hahmlet)으로 쓴다. 2026-12-11에 프리텐다드로 바꿨다가
// 2026-12-12 팀 의견으로 함렛의 Light(300)와 SemiBold(600)를 함께 쓰기로 했다. 보통 글은 300, 굵은 글은 600이다.
// 마포구 글꼴은 라이선스가 파일을 고치거나 다시 배포하는 것을 막는다. 그래서 저장소에 글꼴 파일을 넣지 않고,
// 눈누가 웹 글꼴로 내주는 주소에서 받는다. 함렛(SIL OFL 1.1)도 저장소에 넣지 않고 jsDelivr가 내주는 깃허브 저장소 주소에서 받는다.
// 함렛 웹 글꼴은 굵기 하나가 약 400KB다.
// 받지 못하거나 TIMEOUT_MS가 지나면 그 글꼴 자리는 기기의 기본 고딕으로 그린다.
// 받은 글꼴은 제때 받았을 때만 문서에 더한다. 늦게 온 글꼴이 게임 도중에 글자 모양을 바꾸지 않게 하려는 것이다.
// 글꼴에 없는 글자는 브라우저가 FALLBACK 글꼴로 그린다. 어떤 글자가 없는지는 tools/e2e.js의 공통 항목이 찾는다.

const GameFont = {
  FAMILY: 'MapoDacapo',
  BODY_FAMILY: 'Hahmlet',
  FALLBACK: 'sans-serif',
  TIMEOUT_MS: 10000,
  FACES: [
    // 굵기가 하나뿐인 글꼴이라, 이 글꼴이 모든 굵기를 맡는다고 알려 브라우저가 굵은 글씨를 흉내 내지 않게 한다.
    // textStyle(BOLD)로 쓴 글자도 글꼴 본래 굵기로 나온다.
    { family: 'MapoDacapo', weight: '100 900', format: 'woff',
      url: 'https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/MapoDacapoA.woff' },
    // 굵기 둘에 범위를 나눠 맡겨, 보통(400)으로 부르면 300이, 굵게(700)로 부르면 600이 나오고 브라우저가 굵기를 흉내 내지 않게 한다.
    { family: 'Hahmlet', weight: '100 500', format: 'woff2',
      url: 'https://cdn.jsdelivr.net/gh/hyper-type/hahmlet@f9c5dac25d88015e9f0953253cec1a71854b7d24/fonts/webfonts/Hahmlet-Light.woff2' },
    { family: 'Hahmlet', weight: '600 900', format: 'woff2',
      url: 'https://cdn.jsdelivr.net/gh/hyper-type/hahmlet@f9c5dac25d88015e9f0953253cec1a71854b7d24/fonts/webfonts/Hahmlet-SemiBold.woff2' }
  ],

  // idle, loading, loaded, failed. 하나라도 받지 못했으면 failed이고, 그때도 제때 받은 글꼴은 쓴다.
  state: 'idle',

  // setup()이 한 번 부른다. 불러오는 동안과 받지 못했을 때는 family()와 body()의 뒤쪽 글꼴로 그려진다.
  load() {
    if (typeof FontFace === 'undefined' || !document.fonts) {
      this.state = 'failed';
      return;
    }
    this.state = 'loading';
    const timer = setTimeout(() => {
      if (this.state === 'loading') this.state = 'failed';
    }, this.TIMEOUT_MS);
    let pending = this.FACES.length;
    let allLoaded = true;
    for (const f of this.FACES) {
      const face = new FontFace(f.family, 'url(' + f.url + ") format('" + f.format + "')", { weight: f.weight });
      face.load().then(() => {
        if (this.state === 'loading') document.fonts.add(face);
      }, () => {
        allLoaded = false;
      }).finally(() => {
        pending -= 1;
        if (pending > 0 || this.state !== 'loading') return;
        clearTimeout(timer);
        this.state = allLoaded ? 'loaded' : 'failed';
      });
    }
  },

  // 받았든 못 받았든 기다림이 끝났는지. 못 받았으면 기본 글꼴로 시작한다.
  settled() {
    return this.state === 'loaded' || this.state === 'failed';
  },

  // textFont()에 넘기는 글꼴 이름 줄. 제목, 이름표, 단추
  family() {
    return this.FAMILY + ', ' + this.FALLBACK;
  },

  // 길게 읽는 글. push()와 pop() 사이에서 textFont(GameFont.body())로 바꿔 쓴다.
  body() {
    return this.BODY_FAMILY + ', ' + this.FALLBACK;
  }
};
