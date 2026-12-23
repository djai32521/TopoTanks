# ⛰️ 토포탱크 (TopoTanks)

> **Google AI Studio · Gemini API**로 만든 무료 턴제 포격전 웹 게임
> 에베레스트·그랜드캐니언·한라산·백두산 천지 등 **실제 지구 고도 단면(내장 데이터)** 위에서 각도·힘·바람을 계산해 적 탱크를 쓰러뜨리세요. 적 사령관은 **Gemini**가 직접 탄도를 계산하고 도발 무전을 보냅니다.

**🔗 바로 플레이:** https://djai32521.github.io/TopoTanks/
**🧪 데모 모드(API 키 없이 모든 기능):** https://djai32521.github.io/TopoTanks/?demo

![토포탱크 게임 화면](docs/game_ko.png)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 🗺️ 실제 고도 단면 8종 | 에베레스트, 그랜드캐니언, 몽블랑, 한라산, 킬리만자로, 안데스 아콩카과, 백두산 천지, 데스밸리 (실제 지형을 단순화한 근사값, m 단위 축·수직 과장 배율 표시) |
| 💥 파괴되는 지형 | 폭발마다 크레이터가 파이고, 지형이 무너지면 탱크가 떨어지며 추락 피해 |
| 💣 포탄 4종 | 기본탄(무제한) · 고폭탄 · 분열탄(정점에서 5발로 분열) · 흙폭탄(흙을 쌓아 상대 이동 봉쇄) |
| 🌬️ 바람·물 | 턴마다 바뀌는 바람, 바다·호수(천지)에 떨어진 포탄은 불발 |
| 🤖 Gemini 사령관 | 물리 상수·지형 단면·지난 탄착 오차를 보고 각도·힘·포탄을 **구조화 출력(JSON)**으로 결정 + 도발 무전 |
| 📋 전장 브리핑 | Gemini가 선택한 지형의 실제 지리 사실과 포격 전술을 브리핑 |
| 📰 전투 리포트 | 전투 기록을 Gemini 종군 기자가 기사처럼 분석하고 다음 전투 팁 제시 |
| 🎯 로컬 봇 · 2인 | 키 없이 로컬 봇(쉬움/보통/어려움) 또는 같은 기기 2인 대전 |
| 🔊 효과음 | 음원 파일 없이 WebAudio로 포성·폭발·물보라 합성 |
| 📱 모바일 | 화면 드래그 조준, 터치 버튼, 세로 화면은 카메라가 포탄을 따라감 |
| 🌐 한국어 / English | 기본 한국어, 상단 버튼으로 전환 (`?lang=en`) |

## 사용 방법

1. 키 없이도 **로컬 봇** 또는 **같은 기기 2인**으로 바로 플레이할 수 있습니다.
2. AI 기능을 쓰려면 [Google AI Studio](https://aistudio.google.com/apikey)에서 **Get API key → Create API key**로 무료 키를 발급합니다.
3. 오른쪽 위 **API 키** 버튼에 붙여넣고 모델을 고른 뒤 저장합니다. (기본 모델: `gemini-4-neon` · 최고 성능 `gemini-4-carbon` · 가벼운 `gemini-helium` · 직접 입력)
4. 전장을 고르고 **✨ Gemini 전장 브리핑** → 상대 **🤖 Gemini 사령관** → **💥 전투 시작**.
5. 조작: `←` `→` 포신 각도, `↑` `↓` 힘(Shift를 누르면 미세 조정), `A` `D` 이동, `1`~`4` 포탄, `Space` 발사. 마우스/터치는 화면을 드래그해 조준하고 🔥 발사 버튼.

## 핵심 코드 — Gemini가 직접 포를 쏜다

```js
const AI_SCHEMA = {
  type: "OBJECT",
  properties: {
    angle:  { type: "INTEGER" },                 // 0=오른쪽, 90=수직, 180=왼쪽
    power:  { type: "INTEGER" },                 // 10~100
    weapon: { type: "STRING", enum: ["shell", "heavy", "cluster", "dirt"] },
    plan:   { type: "STRING" },                  // 계산 근거 한 줄
    taunt:  { type: "STRING" }                   // 상대에게 보내는 무전
  },
  required: ["angle", "power", "weapon", "plan", "taunt"]
};
// 물리 상수 + 두 탱크 사이 지형 높이 + 지난 탄착 오차(miss, px)를 함께 보낸다
const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-4-neon:generateContent", {
  method: "POST",
  headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
  body: JSON.stringify({
    contents: [{ role: "user", parts: [{ text: prompt + JSON.stringify(situation) }] }],
    generationConfig: { responseMimeType: "application/json", responseSchema: AI_SCHEMA }
  })
});
```

Gemini의 답은 범위를 검사(각도 방향·힘 10~100·남은 탄약)한 뒤 그대로 게임에 적용됩니다. 응답이 실패하면 로컬 봇(탄도 시뮬레이션 탐색)이 대신 쏩니다.

## 로컬 실행

빌드 과정이 없는 순수 HTML/CSS/JS 앱입니다. ES 모듈을 쓰므로 로컬 서버로 실행하세요.

```bash
git clone https://github.com/djai32521/TopoTanks.git
cd TopoTanks
npx serve .        # 또는 python -m http.server 8080
```

## 파일 구조

```
index.html   화면 구조 + SEO 메타태그 + JSON-LD
app.js       고도 단면 데이터·지형 파괴·탄도 물리, 봇/Gemini 사령관, 브리핑·리포트, 효과음
i18n.js      한국어/영어 문구 + 지형 설명 + 데모 AI 무전/리포트
styles.css   스타일 (반응형, 모바일 터치 컨트롤)
```

## 고도 데이터에 대해

각 전장은 실제 지형의 대표 고도(정상·계곡·해안 등)를 20~30개 지점으로 단순화한 뒤 곡선 보간한 **근사 단면**입니다. 게임용이므로 측량·등산 정보로 쓰지 마세요. 화면 왼쪽 위에 수직 과장 배율이 표시됩니다.

## 시리즈: AI Studio 게임 31선

9번째 게임입니다. 전체 목록과 다른 게임은 블로그와 [GitHub 프로필](https://github.com/djai32521)에서 확인하세요.

## 라이선스

MIT

---

### English

**TopoTanks** — a free turn-based artillery game built with Google AI Studio (Gemini API). Battle on simplified real-world elevation profiles (Everest, Grand Canyon, Mont Blanc, Hallasan, Kilimanjaro, Aconcagua, Baekdusan's Heaven Lake, Death Valley) with destructible terrain, wind, water and four shell types. Gemini acts as the enemy commander: it receives the physics constants, the terrain between the tanks and its previous miss distances, and returns angle/power/weapon plus a taunt as structured JSON. Gemini also writes battlefield briefings and a post-battle report. Playable without an API key (local bot, 2 players on one device; `?demo` shows every AI feature). Default model `gemini-4-neon`. Korean by default, English via the top-right toggle.
