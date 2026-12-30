# 글자 이름·낱말 음성 만들기 (Supertonic 3)

앱이 읽어 주는 글자 이름("기역", "에이", "삼" …)과 카드 낱말("토끼", "버스" …)은
[Supertonic 3](https://github.com/supertone-oss-archive/supertonic)의 여성 2번(F2) 목소리로
**PC에서 미리 만든 음성 파일**(`public/voice/*.ogg`)이다.
파일이 없거나 재생에 실패하면 앱은 기기 내장 음성으로 대신 읽는다.

프로그램과 모델은 이 폴더의 `.supertonic/`(약 1GB)에 있고 git에 올리지 않는다.
읽는 말(`src/games/keyboard/glyphs.ts`)이나 낱말(`src/games/cards/cardData.ts`)을 바꿨을 때만 아래를 다시 하면 된다.

## 다시 만들기

PowerShell, 이 폴더(`tools/tts`)에서:

```powershell
cd ..\..; npm run voice:texts; cd tools\tts
.\.supertonic\venv\Scripts\python.exe generate_voice.py           # 없는 파일만
.\.supertonic\venv\Scripts\python.exe generate_voice.py --force   # 모두 다시
```

옵션: `--voice F2`(기본, F1~F5·M1~M5) · `--speed 0.9`(기본, 조금 느리게) · `--limit 5`(앞 5개만) ·
`--only 소 말`(지정한 말만) · `--out out\test`(다른 폴더로).
이미 있는 파일은 건너뛰므로, 몇 개만 다시 만들 때는 `--only 소 말 --force`처럼 `--force`를 함께 쓴다.

낱말을 뺐을 때는 남은 음성 파일을 직접 지운다. 남거나 빠진 파일은 단위 테스트가 알려 준다.

## 처음 한 번: 환경 만들기 (Windows, Python 3.12)

Supertonic은 2026년에 개발과 지원이 끝났으므로, 확인한 판을 고정해서 받는다.

```powershell
git clone https://github.com/supertone-oss-archive/supertonic.git .supertonic\src
git -C .supertonic\src checkout 1e9799e964ea4c0dad7cde993b65c3c813a7b373
py -3.12 -m venv .supertonic\venv
.\.supertonic\venv\Scripts\python.exe -m pip install -r .supertonic\src\py\requirements.txt huggingface_hub
.\.supertonic\venv\Scripts\hf.exe download supertone-oss-archive/supertonic-3 --revision aafc6e32416a594460b32413efc49d7fe4ce6d46 --local-dir .supertonic\model
```

## 사용 조건

- 코드는 MIT, 모델은 OpenRAIL-M이다. 만든 음성에 대해 제작사는 권리를 주장하지 않지만, 금지 용도가 정해져 있다.
- 그중 하나가 **기계가 만든 소리라고 밝히는 것**이다. 부모 메뉴 맨 아래 안내와 저장소 README에 적어 두었으니 지우지 않는다.

2026-12-30까지는 MeloTTS를 썼다. 그때의 설치 방법은 git 기록에 있다.
