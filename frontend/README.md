# 프론트

배당 대시보드 화면. 폰 홈 화면에 설치해 쓰는 React + TypeScript PWA 다. 화면은 로그인, 대시보드(`/`), 미래에셋 입력(`/input`), 계좌 관리(`/accounts`)다.

## 요구 사항

- Node 는 `.nvmrc` 의 메이저(LTS)를 쓰고, 패키지는 npm 으로 설치한다.
- 화면이 부르는 `/api` 는 로컬에서 띄운 백엔드가 받는다. 띄우는 법은 아래 "로컬에서 끝까지 띄우기"와 `backend/README.md` 에 있다.

명령은 모두 `frontend/` 에서 실행한다.

```sh
npm ci
```

`.npmrc` 의 `save-exact=true` 때문에 `npm install <패키지>` 는 정확한 버전으로 적힌다.

## 개발 서버

```sh
npm run dev
```

`http://localhost:5173` 에 뜬다. `/api` 요청은 `http://localhost:8080` 의 백엔드로 넘긴다. 개발 서버에서는 서비스 워커를 쓰지 않는다.

## 로컬에서 끝까지 띄우기

터미널 두 개를 쓴다.

1. `backend/` 에서 DB 와 API 모드를 띄운다. 로그인 값 셋(`APP_LOGIN_USERNAME`, `APP_LOGIN_PASSWORD_HASH`, `APP_JWT_SECRET`)은 `backend/README.md` 의 "환경변수" 대로 만들어 같은 터미널에 export 한다. 토스 키는 맥 키체인에서 읽는다.

   ```sh
   docker compose up -d
   export TOSS_CLIENT_ID="$(security find-generic-password -a "$USER" -s investment-dashboard.toss-client-id -w)"
   export TOSS_CLIENT_SECRET="$(security find-generic-password -a "$USER" -s investment-dashboard.toss-client-secret -w)"
   ./gradlew bootRun --args='--spring.profiles.active=local'
   ```

2. `frontend/` 에서 `npm run dev` 를 실행한다.
3. 브라우저로 `http://localhost:5173` 을 열고 `APP_LOGIN_USERNAME` 과 해시를 만들 때 쓴 비밀번호로 로그인한다.

- 토스 키는 `지금 동기화` 에만 쓴다. 키가 없으면 동기화가 `동기화 실패: 토스 키 없음` 으로 끝나고, 다른 화면은 그대로 쓸 수 있다. 토스에 등록한 허용 IP 에서 실행해야 한다.
- 키체인에 키를 넣을 때는 `security add-generic-password -a "$USER" -s investment-dashboard.toss-client-id -U -w` 처럼 `-w` 를 맨 끝에 두고 값은 프롬프트에 입력한다. 키를 명령줄에 그대로 쓰면 셸 기록에 남는다.
- 사파리에서도 새로고침 뒤 로그인이 유지된다. 로컬 프로필(`application-local.yml`)이 `app.cookie.secure: false` 라 refresh 쿠키에 Secure 가 붙지 않기 때문이다. 사파리는 `http://localhost` 에서 Secure 쿠키를 저장하지 않고, 크롬·파이어폭스는 저장한다.

## API 타입

```sh
npm run gen:api
```

저장소의 `openapi/dashboard-api.json` 에서 `src/api/schema.gen.ts` 를 만든다. 이 파일은 git 이 무시하고 손으로 고치지 않는다. `npm run check` 가 매번 다시 만든다.

백엔드 응답을 바꾸면 이 순서로 맞춘다.

1. 백엔드 응답을 고친다.
2. `backend/` 에서 OpenAPI 문서를 다시 쓴다. `UP-TO-DATE` 로 건너뛰면 `--rerun` 을 붙인다.

   ```sh
   ./gradlew test --tests '*OpenApiDocumentTest' -PupdateOpenApi
   ```

3. `frontend/` 에서 `npm run gen:api` 로 타입을 다시 만들고 `npm run check` 로 확인한다.

- 2번을 빼먹으면 백엔드 `./gradlew check` 의 `OpenApiDocumentTest` 가 커밋한 문서와 지금 API 가 다르다며 실패한다.
- 문서가 바뀌면 기기에 저장해 둔 서버 데이터는 다음 실행 때 복원하지 않는다. 문서의 해시(`apiContractHash.ts`)를 저장본의 버전으로 쓴다.

## 검사

```sh
npm run check
```

`gen:api` → `typecheck` → `lint` → `format:check` → `test` → `build` 를 차례로 돌리고 하나라도 실패하면 멈춘다. CI 의 `lint-test-and-build-pwa` job(`.github/workflows/lint-test-and-build-pwa.yml`)도 같은 명령을 돌린다. 포맷은 `npm run format` 으로 맞춘다.

## 빌드와 PWA

```sh
npm run build
npm run preview
```

- `dist/` 에 앱, `manifest.webmanifest`, 서비스 워커 `sw.js`, 아이콘 PNG·ICO 가 생긴다. `npm run preview` 는 `http://localhost:4173` 에서 `dist/` 를 띄운다.
- 서비스 워커 원본은 `src/sw.ts` 다. 빌드 산출물을 미리 캐시하고 화면 이동은 `index.html` 로 보낸다. `/api` 는 건드리지 않는다.
- 아이콘 PNG·ICO 는 빌드할 때 `public/icon.svg` 에서 만든다(`pwa-assets.config.ts`). 바이너리는 저장소에 넣지 않는다.
- 서비스 워커와 홈 화면 설치는 HTTPS 나 `localhost` 에서만 동작한다. 폰에 설치하려면 HTTPS 로 서빙해야 하고, 지금은 그 배포가 없다.

## 의존성 메모

- `package.json` 의 `overrides` 는 `workbox-build` 의 `glob` 을 13.0.7 로 올린다. workbox-build 7.4.1 이 요구하는 glob 11 의 deprecated 문구에 이메일 주소가 있어 lockfile 에 들어가고, 저장소의 유출 검사가 이메일을 막기 때문이다. workbox-build 가 더 새 glob 을 지원하면 지운다.
