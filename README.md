# 용산겜 (용의 보물산) · Dragon's Hoard

잠든 용의 보물산을 노리는 고블린 도둑을 **용의 발톱**으로 잡아 금화 산을 끝없이 높이는 다크 판타지 도트 로그라이트.

- 웹: https://hyeongbok-lim.github.io/yongsan/
- 관리자: https://hyeongbok-lim.github.io/yongsan/admin.html
- 개인정보처리방침: https://hyeongbok-lim.github.io/yongsan/privacy.html · 이용약관: /terms.html
- Firebase 프로젝트: yongsan (ID yongsan-c26e2, Firestore 서울 리전). 보안 규칙 원본은 firestore.rules
- 플랫폼: 웹(GitHub Pages) → iOS → Android (Capacitor)

## 실행

```bash
npm install
npm run dev      # 개발 서버
npm run build    # dist/ 에 배포용 빌드
npm run sim -- 30 40   # 밸런스 시뮬레이션(봇 30번 도전, 최대 40라운드)
```

`main` 브랜치에 푸시하면 GitHub Actions가 빌드해서 Pages로 자동 배포한다.

## 폴더 구조

```
src/
  main.js            진입점: 장면 등록, 입력, 게임 루프
  config/balance.js  밸런스 테이블 (모든 수치는 여기서 조정)
  data/              도둑·비늘(스킬트리)·유물 정의
  core/              캔버스, 픽셀 도구, 저장, 소리, 숫자 표시
  art/               도트 데이터 (팔레트 + 픽셀 맵, 에셋 구매 없이 코드로 제작)
  game/              라운드 진행, 능력치 계산, 그리기
  scenes/            타이틀·정산·유물·스킬트리 화면, 장면 이동
  ui/                메뉴 레이어
tools/balance-sim.mjs  실제 라운드 코드로 봇을 돌려 통과율·벽 위치를 측정
  assets/fonts/      Galmuri 픽셀 폰트 (OFL)
```

## 보안

공개 저장소이므로 서비스 계정 키, 서명 인증서, 비밀번호, `.env`는 커밋하지 않는다(`.gitignore` 참고).
Firebase 웹 설정값은 공개돼도 되는 값이며, 접근 제어는 Firestore 보안 규칙으로 한다.

## 라이선스

- 폰트: Galmuri (SIL Open Font License 1.1) — `src/assets/fonts/OFL.md`

## 앱(iOS·Android)

Capacitor 9로 웹 빌드(`dist`)를 앱에 넣는다. 앱 고유 ID `com.hyeongbok.yongsan`, Node 24 이상 필요.

```
npm install
npm run ios       # 빌드 → iOS 프로젝트에 복사 → Xcode 열기
npm run android   # 빌드 → Android 프로젝트에 복사 → Android Studio 열기
```

- AdMob 앱 ID는 지금 구글 테스트 ID(`ios/App/App/Info.plist`, `android/app/src/main/AndroidManifest.xml`). 출시 전 용산겜 전용 실제 ID로 교체.
- 아이콘·시작 화면 원본은 `assets/`, 바꾼 뒤 `npx @capacitor/assets generate`.
- 서명 인증서·키스토어·비밀번호는 절대 커밋하지 않는다(.gitignore로 막음).
