// 게임의 수치와 규칙 스위치를 모두 이 파일 한곳에 둔다.
// 기획서에 없거나 기획서끼리 맞지 않는 규칙도 여기 값으로 바꿔 볼 수 있다. 기본값과 그 근거는 README의 설정값 표에 있다.

const CONFIG = {
  // 시간
  TIME_LIMIT_SEC: 300,              // 제한 시간(초)
  WARNING_SEC: 30,                  // 타이머가 빨개지는 남은 시간(초)
  FLASHBACK_SEC: 10,                // 회상 길이(초)
  PHOTO_REVIEW_COSTS_TIME: false,   // 본 사진을 다시 볼 때도 회상 시간이 드는지
  PAUSE_WHEN_HIDDEN: true,          // 탭을 비운 동안 게임을 멈출지. false면 돌아왔을 때 비운 시간만큼 타이머가 줄어 있다
  PAUSE_DURING_CALL: true,          // 통화 창이 떠 있는 동안 남은 시간을 멈출지. 회상은 이 값과 상관없이 시간이 흐른다
  PAUSE_IN_NOTEBOOK: true,          // [수첩]이 열려 있는 동안 남은 시간을 멈출지

  // 대사
  TYPE_CPS: 30,                     // 대사 창에 1초에 나오는 글자 수(공백 포함). 0이면 한 줄이 한 번에 다 나온다
  TYPE_PAUSE_END: 0.2,              // 마침표, 물음표, 느낌표, 말줄임표 뒤에서 더 쉬는 시간(초)
  TYPE_PAUSE_COMMA: 0.08,           // 쉼표 뒤에서 더 쉬는 시간(초)

  // 조사와 숨기기
  ALLOW_UNHIDE: true,               // 숨긴 물건을 다시 꺼낼 수 있는지. 전화 힌트를 듣고 실수로 숨긴 물건을 되돌릴 수 있게 켠다(2026-12-07 사용자 결정)
  SHOW_HIDDEN_COUNT: true,          // HUD에 숨긴 물건 개수를 표시할지

  // 청소 제스처
  BLANKET_STROKES: 3,               // 이불을 다 개는 횟수. 이불 위를 누를 때마다 한쪽 끝이 접힌다
  BLANKET_MIN_RATIO: 0.5,           // 이불을 끄는 도중 끝이 한 번 접힌 모습이 되는 가로 이동(이불 폭 대비)
  STAIN_BRUSH: 12,                  // 얼룩을 문지르는 손 둘레의 반지름(논리 좌표 px). 이 원이 지나간 자리만 지워진다
  STAIN_DONE_RATIO: 0.85,           // 얼룩을 이만큼 지우면 남은 얼룩이 저절로 사라진다

  // 점수
  SCORE_BLANKET: 25,                // 이불을 다 갰을 때
  SCORE_STAINS: 25,                 // 얼룩을 모두 닦았을 때
  SCORE_TRASH_EACH: 5,              // 쓰레기 1개
  SCORE_LAUNDRY_EACH: 5,            // 빨래 1벌
  UNPROCESSED_PENALTY: 0,           // 처리하지 못한 쓰레기, 빨래 1개당 추가 감점. 기획서의 '미처리 1개당 -5점'이 추가 감점이라면 5
  MINE_HIDE_PENALTY: 10,            // 숨긴 내 물건 1개당 감점
  CURRENT_HIDE_PENALTY: 15,         // 숨긴 현 남친 물건 1개당 감점
  TIME_BONUS_PER_10SEC: 1,          // 남은 10초당 보너스
  TIME_BONUS_MAX: 10,               // 보너스 최대
  BONUS_REQUIRES_ALL_CLEAN: true,   // 청소를 모두 끝내야 보너스를 주는지
  SCORE_CAP: 100,                   // 최종 점수 상한. null이면 상한 없음

  // 엔딩
  BAD2_SCORE_BELOW: 50,             // 이 점수 미만이면 bad2
  TRUE_MIN_SCORE: 90,               // true 최소 점수
  TRUE_MINE_HIDE_ALLOWED: 1,        // true에서 허용하는 내 물건 숨김 수. 새 기획서 9장(2026-12-07)대로 1
  TRUE_REQUIRES_EARLY_FINISH: false, // true에 [준비 완료]로 일찍 끝냄이 필요한지. 2026-12-14 기획 담당 의견으로 false
  SPECIAL_MIN_SCORE: 60,            // special 최소 점수
  SPECIAL_BEFORE_TRUE: true,        // special을 true보다 먼저 판정할지. 새 기획서 9장대로 true

  // 소리(src/sound.js). 소리 파일이 하나도 없으면 소리를 내지 않고 소리 단추도 숨긴다
  SOUND_BGM_VOLUME: 0.5,            // 배경음악 크기(0~1)
  SOUND_SFX_VOLUME: 0.9,            // 효과음 크기(0~1)
  SOUND_AMB_VOLUME: 0.25,           // 배경 소리 크기(0~1). 크기를 맞춘 배경음악보다 6dB 작다
  SOUND_DUCK: 0.4,                  // 회상과 통화 중에 배경음악과 배경 소리를 줄이는 배수
  SOUND_HURRY_RATE: 1.12,           // 남은 시간이 WARNING_SEC 이하일 때 플레이 곡(b2)을 트는 빠르기

  // 과제전 설치(src/kiosk.js). 시작 화면이 아닌 곳에서 입력이 없으면 처음 화면으로 돌아간다
  IDLE_RESET_SEC: 90,               // 마지막 입력 뒤 처음 화면으로 돌아가기까지의 시간(초). null이면 돌아가지 않는다
  IDLE_WARN_SEC: 15,                // 돌아가기 전 남은 초를 세는 알림을 띄워 두는 시간(초)

  // 시험용
  DEBUG_KEYS: false                 // ?dev 없이 연 화면에서도 디버그 키를 쓸지. 과제전 관람객이 잘못 누르지 않게 끈다(2026-12-15). ?dev로 열면 늘 켜진다
};
