# 금세당 · AI 비서실 현황판

금세당 · Playtune Korea 채널 운영 현황과 다가오는 일정을 아이폰 홈 화면에서 한눈에 보는 페이지입니다.

- 주소: https://playtunekorea.github.io/kumsedang-dashboard/
- 아이폰 사파리에서 열고 **공유 → 홈 화면에 추가** 하면 앱처럼 뜹니다.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면(디자인·렌더링). 거의 건드릴 일 없음 |
| `data.json` | **수치·일정 데이터. 정기 점검 때 여기만 고쳐 push하면 화면이 바뀝니다** |
| `apple-touch-icon.png`, `icon-*.png`, `icon.svg` | 홈 화면 아이콘 |
| `manifest.webmanifest` | 앱 이름·테마 설정 |
| `.nojekyll` | GitHub Pages가 Jekyll 없이 그대로 올리도록 |

## data.json 고치는 법

```jsonc
{
  "updatedAt": "2026-11-30T20:41:00+09:00",   // 마지막으로 실제 확인한 시각
  "updatedLabel": "11월 30일 20:41 점검 기준",  // 화면에 보이는 문구
  "nextCheck": "다음 자동 점검 12월 1일 09:30",
  "headline": { "title": "5채널 정상 운영 중", "sub": "확인 대기 2건", "tone": "ok" },
  "chips":    [ { "label": "자동 점검", "value": "09:30 · 14:00 · 20:30", "tone": "ok" } ],
  "channels": [ { "name": "...", "handle": "...", "status": "정상", "tone": "ok",
                  "metrics": [ { "label": "팔로워", "value": "14", "sub": "목표 100" } ],
                  "note": "한 줄 메모", "url": "https://..." } ],
  "upcoming": [ { "date": "2026-12-01", "time": "09:05", "title": "사주랩 3주차 승인 확인",
                  "tag": "확인", "tone": "wait" } ],
  "links":    [ { "emoji": "🎧", "label": "유튜브", "href": "https://..." } ]
}
```

- `tone`: `ok`(초록) / `wait`(노랑) / `warn`(빨강) / `live`(파랑)
- `upcoming`은 날짜순으로 넣고, 지난 날짜는 화면에서 자동으로 빠집니다. `date`가 오늘이면 강조됩니다.
- `metrics`는 카드당 4개가 2×2로 가장 예쁩니다.

## ⚠️ 공개 페이지입니다

이 저장소와 페이지는 **누구나 볼 수 있습니다.** 아래는 절대 넣지 않습니다.

- 고객 이름·생년월일·연락처·이메일 등 개인정보
- 입금 계좌번호, 사업자등록번호, 집/사무실 주소, 휴대폰 번호
- 계정 로그인 ID·비밀번호·토큰

공개 채널의 요약 수치, 일정, 공개 링크만 넣습니다.

## 갱신

```bash
cd kumsedang-dashboard
# data.json 수정 후
git add data.json && git commit -m "점검 갱신 $(date +%m-%d\ %H:%M)" && git push
```

push 후 GitHub Pages가 1분 안에 반영합니다. 홈 화면 앱에서 아래로 당기거나 새로고침 버튼을 누르면 최신 값이 뜹니다.
