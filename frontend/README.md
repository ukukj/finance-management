# 프론트

배당 대시보드 화면. 폰 홈 화면에 설치해 쓰는 React + TypeScript PWA 다.

명령은 모두 `frontend/` 에서 실행한다. Node 는 `.nvmrc` 의 메이저(LTS)를 쓰고, 패키지는 npm 으로 설치한다.

```sh
npm ci
```

`.npmrc` 의 `save-exact=true` 때문에 `npm install <패키지>` 는 정확한 버전으로 적힌다.

## 개발 서버

```sh
npm run dev
```

`http://localhost:5173` 에 뜬다. `/api` 요청은 `http://localhost:8080` 의 백엔드로 넘긴다. 백엔드는 `backend/README.md` 의 API 모드로 띄운다. 개발 서버에서는 서비스 워커를 쓰지 않는다.

## API 타입

```sh
npm run gen:api
```

저장소의 `openapi/dashboard-api.json` 에서 `src/api/schema.gen.ts` 를 만든다. 이 파일은 git 이 무시하고 손으로 고치지 않는다. `npm run check` 가 매번 다시 만든다.

## 검사

```sh
npm run check
```

`gen:api` → `typecheck` → `lint` → `format:check` → `test` → `build` 를 차례로 돌리고 하나라도 실패하면 멈춘다. CI 의 `check` job 도 같은 명령을 돌린다. 포맷은 `npm run format` 으로 맞춘다.

## 빌드와 PWA

```sh
npm run build
npm run preview
```

- `dist/` 에 앱, `manifest.webmanifest`, 서비스 워커 `sw.js` 가 생긴다.
- 서비스 워커 원본은 `src/sw.ts` 다. 빌드 산출물을 미리 캐시하고 화면 이동은 `index.html` 로 보낸다. `/api` 는 건드리지 않는다.
- 아이콘 PNG·ICO 는 빌드할 때 `public/icon.svg` 에서 만든다(`pwa-assets.config.ts`). 바이너리는 저장소에 넣지 않는다.

## 의존성 메모

- `package.json` 의 `overrides` 는 `workbox-build` 의 `glob` 을 13.0.7 로 올린다. workbox-build 7.4.1 이 요구하는 glob 11 의 deprecated 문구에 이메일 주소가 있어 lockfile 에 들어가고, 저장소의 유출 검사가 이메일을 막기 때문이다. workbox-build 가 더 새 glob 을 지원하면 지운다.
