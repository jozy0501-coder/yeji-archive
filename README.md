# Archive

A quiet, monochrome link inbox: paste-free capture, a preview the moment it lands, tags picked with one tap.

- **+ 를 누르면 바로 담김** — 복사해 둔 링크를 클립보드에서 읽어 그 자리에서 `대기 중`에 넣습니다. 입력 폼도 태그 단계도 없습니다. 클립보드를 읽지 못하거나 링크가 없을 때만 붙여넣기 화면이 대신 열립니다.
- **미리보기 카드** — 링크를 담는 즉시 YouTube 는 `i.ytimg.com` 썸네일과 oEmbed 제목, Instagram 은 `/media/?size=l` 게시물 이미지를 보여 주고, 그 밖의 페이지는 CORS 프록시(`api.allorigins.win`, 마지막 수단으로 `api.microlink.io`)에서 `og:image`/`og:title` 을 읽습니다. 불러오는 동안은 스켈레톤, 봇 차단·이미지 실패는 깨진 아이콘 대신 플랫폼 비주얼 카드로 떨어집니다. 받아 온 제목·썸네일은 항목에 저장되어 동기화에도 함께 갑니다.
- **카드를 한 번 누르면 태그 시트** — 직접 쓰지 않고 `카페 · 맛집 · 쇼핑 · 여행 · 인테리어·소품 · 뷰티·패션 · 릴스·영상 · 정보·참고 · 집·살림 · 운동·건강` 칩을 눌러 다중 선택합니다. **+ 새 태그**로 이름을 적어 넣으면(1~20자, 중복 불가) 목록 끝에 붙고 그 카드에 바로 선택되고, **편집**을 누르면 칩에 × 가 붙어 기본 태그든 직접 만든 태그든 지울 수 있습니다(그 태그를 갖고 있던 카드에서도 함께 빠지고, 위쪽 필터에서도 즉시 사라집니다. 실수했을 땐 실행 취소, 모두 지웠다면 `기본 태그 복원`). 같은 시트에서 제목·메모 수정, 사진, 원본 링크 열기, 완료로 이동, 삭제가 됩니다. 목록 위쪽 칩은 붙인 태그로 모아 봅니다.
- **대기 중 / 완료 folders** — an item waits in the inbox until you press **저장 완료** and choose where you saved it (네이버 지도, 유튜브, 인스타그램, 구매/장바구니, 메모/노션, or 직접 입력). The card then shows `✓ 네이버 지도 저장됨` with the time and moves to 완료, where it can be returned to the inbox or deleted.
- **Share links** — opening `?add=<text or URL>` or `?url=…&title=…&text=…` files the link straight into the inbox with the link pulled out of the share text. The parameters are cleared from the address bar after use.
- **Backup** — `···` → JSON 백업 / 백업 가져오기, plus 완료 폴더 비우기.
- **GitHub sync** — `···` → **GitHub 동기화** takes a fine-grained or classic token (repo `Contents: Read and write` on the private repo `jozy0501-coder/Test-`) and keeps `archive-data.json` on its `main` branch in step with the device. The token stays in this browser's localStorage, never in the URL. Items merge by id on `updatedAt` (newest wins) and removals travel as tombstones, so an item deleted on one device does not come back from the other. The tag list rides in the same file (`tags`, `tagsAt`); the later edit wins, and a file written before that field existed keeps the device's list. Sync runs on load, on returning to the app, and right after every add / edit / tag change / 저장 완료 / delete / 완료 폴더 비우기. The header pill shows `동기화됨` or `로컬 전용`; tap it to open the settings sheet.
- **PWA** — installable, offline shell (`my-archive-v4-7`), data in IndexedDB on the device, plus the private repo when sync is on.

## Files

```
index.html            app shell
assets/css/style.css  monochrome styles
assets/js/app.js      all app logic (no dependencies)
manifest.json         PWA manifest
sw.js                 service worker (cache: my-archive-v4-7)
preview.html          phone-frame preview of the app
data/items.json       empty; the app no longer seeds data from it
```

## Run locally

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Served by GitHub Pages at <https://jozy0501-coder.github.io/yeji-archive/>.

## Add to Home Screen (iPhone)

1. Open the site in Safari.
2. Tap Share → **홈 화면에 추가**.
