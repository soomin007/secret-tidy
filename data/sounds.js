// 소리 자리 표. 번호는 2026-12-07에 정한 소리 목록이다(배경음악 b1~b5, 효과음 s1~s19). 팀원에게 이 번호로 파일을 부탁하므로 번호를 바꾸거나 다른 뜻으로 쓰지 않는다.
// 파일은 sound/<번호>.<확장자>에 두고, 어느 번호에 파일이 있는지는 tools/sound.js가 data/sound-files.js에 적는다.
// kind는 bgm(배경음악, 한 번에 한 곡만 반복)과 sfx(효과음)다. loop인 효과음은 그 상황이 이어지는 동안 반복하고, maxSec가 있으면 그 초까지만 낸다.
// period가 있는 반복 소리는 앞의 무음을 뺀 소리를 period초 길이로 맞춰(짧으면 뒤를 무음으로 채우고 길면 자른다) period초마다 한 번 낸다. 째깍 한 번이나 벨 한 번만 든 파일도 일정한 간격으로 나게 하려는 것이다.
// volume은 같은 종류끼리 맞춘 뒤 곱하는 기본 크기이고, fallback은 파일이 없을 때 대신 트는 번호다.
// b5는 사진 회상 동안만 트는 곡이다. 회상이 끝나면 하던 곡을 멈춘 자리부터 다시 튼다(src/sound.js).

const SOUNDS = [
  { id: 'b1', kind: 'bgm', name: '제목부터 안내까지' },
  { id: 'b2', kind: 'bgm', name: '플레이 5분' },
  { id: 'b3', kind: 'bgm', name: '좋은 엔딩', fallback: 'b1' },
  { id: 'b4', kind: 'bgm', name: '배드 엔딩' },
  { id: 'b5', kind: 'bgm', name: '회상', fallback: 'b2' },
  { id: 's1', kind: 'sfx', name: '물건 집기' },
  { id: 's2', kind: 'sfx', name: '숨김 장소에 넣기' },
  { id: 's3', kind: 'sfx', name: '휴지통에 버리기' },
  { id: 's4', kind: 'sfx', name: '빨래 바구니에 넣기' },
  { id: 's5', kind: 'sfx', name: '제자리로 돌아감' },
  { id: 's6', kind: 'sfx', name: '메모 열기' },
  { id: 's7', kind: 'sfx', name: '이불 한 번 쓸기' },
  { id: 's8', kind: 'sfx', name: '얼룩 문지르기', loop: true },
  { id: 's9', kind: 'sfx', name: '청소 하나 끝' },
  { id: 's10', kind: 'sfx', name: '고양이 놓기' },
  { id: 's11', kind: 'sfx', name: '전화 벨', loop: true, maxSec: 6, period: 3 },
  { id: 's12', kind: 'sfx', name: '회상 시작' },
  { id: 's13', kind: 'sfx', name: '초침', loop: true, period: 1 },
  { id: 's14', kind: 'sfx', name: '초인종' },
  { id: 's15', kind: 'sfx', name: '버튼', volume: 0.6 },
  { id: 's16', kind: 'sfx', name: '오프닝 알람', volume: 0.5 },
  { id: 's17', kind: 'sfx', name: '통화 끝' },
  { id: 's18', kind: 'sfx', name: '현관문 열림' },
  { id: 's19', kind: 'sfx', name: '현관문 닫힘' }
];

// 오프닝과 엔딩에서 문구가 소리를 적은 줄. where는 오프닝(story)이나 엔딩 id다.
// 그 줄이 화면에 나오면 한 번 내고, loop인 소리는 그 줄이 떠 있는 동안 이어 낸다.
// 문구는 data/content.js에서 글자를 찾아 맞추므로(exact면 줄 전체가 같아야 한다), 줄마다 꼭 한 줄만 맞는지 tools/check.js가 본다.
const SOUND_LINES = [
  { where: 'story', text: '알람 소리는', sound: 's16' },
  { where: 'story', text: '따르릉.. 따르릉', sound: 's11' },
  { where: 'story', text: '따르릉! 따르릉!!', sound: 's11' },
  { where: 'story', text: '툭.', exact: true, sound: 's17' },
  { where: 'true', text: '딩동', sound: 's14' },
  { where: 'true', text: '현관문을 열었다', sound: 's18' },
  { where: 'normal', text: '현관문을 연', sound: 's18' },
  { where: 'special', text: '째깍거리는 시계 초침 소리', sound: 's13' },
  { where: 'special', text: '현관문이 열렸고', sound: 's18' },
  { where: 'bad1', text: '서아야, 나 왔어', sound: 's18' },
  { where: 'bad2', text: '달칵', sound: 's18' },
  { where: 'bad2', text: '현관문이 조용히 닫히는 소리', sound: 's19' }
];
