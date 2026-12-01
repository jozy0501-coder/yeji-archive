# Archive

A quiet, monochrome personal archive: capture a copied link in one tap, classify it with tags, keep notes in a folder of their own, and dictate a memo out loud. Four screens live behind a floating pill tab bar.

- **홈** — the feed of everything you kept. **+** reads the clipboard and files the link at once (no form, no tag step); the preview fills in behind it. Tag chips across the top filter the feed, and 설정 holds sync, backup and the optional Gemini key.
- **동영상 (미분류)** — only the pages that carry no tag yet. Tap one, pick tags, and it leaves the list immediately.
- **메모** — write, edit and delete notes. Voice memos land here too, with the date and a source badge (직접 / 음성 / AI 음성).
- **내 프로필** — the saved-page count and the memo count up top, then every folder (tag) in a vertical list with its own count, plus 미분류 and 메모 rows. A row opens that folder's items.
- **AI 음성 메모 · 아카이브 검색** — the round mic button above the tab bar opens a sheet with two jobs. Write it down: the transcript is tidied into a title and a memo (Gemini key) or cleaned up and saved as spoken. Or look something up: say “안산 카페 찾아줘” and the ending word tells the sheet this is a search, so it flips to **아카이브 검색** and looks through titles, tags, summaries, notes, memos, hosts and URLs, ranking the matches and opening any of them on tap. The two tabs can be picked by hand as well, and with a Gemini key the query's keywords and near-synonyms are added to the search.
- **요약** — every saved link keeps a `summary` of one to three lines: the page's `og:description` / meta description through a CORS proxy, microlink's description when that proxy will not answer, or the first real sentences of the page text through `r.jina.ai`. With a Gemini key the description is rewritten into Korean. The summary sits between the title and the tags on the card, rides along in the sync file, and can be written or corrected by hand in the card's 요약 field.
- **미리보기 카드** — YouTube stills (`i.ytimg.com` + noembed title), Instagram post images through the image proxy, and other pages through `api.allorigins.win` (last resort `api.microlink.io`) reading `og:image` / `og:title`. A blocked site falls back to a clean platform card instead of a broken icon.
- **태그** — one tap on a card opens the chip sheet. `+ 새 태그` adds one of your own and puts it on the card; `편집` shows × on every chip so the list itself can be trimmed (실행 취소 available). The list travels with the sync file.
- **저장 완료 / 완료** — an inbox item becomes 완료 with the place you saved it (네이버 지도, 유튜브, 인스타그램, 구매/장바구니, 메모/노션, 직접 입력), and the home feed can be narrowed to 모두 · 대기 중 · 완료.
- **공유 링크** — `?add=<text or URL>` or `?url=…&title=…&text=…` files the link straight away, pulling it out of the share text.
- **GitHub 동기화** — 설정 → **GitHub 동기화** takes a token (Contents: Read and write on the private repo `jozy0501-coder/Test-`) and keeps `archive-data.json` on `main` in step: `items` and `memos` merge by id on `updatedAt` (newest wins), removals travel as `deleted` / `deletedMemoIds` tombstones, and `tags` / `tagsAt` carry the chip list. A file written before `memos` existed still opens and simply keeps the device's notes.
- **PWA** — installable, offline shell (`my-archive-v5-3`), data in IndexedDB on the device, plus the private repo when sync is on.

## Files

```
index.html            app shell (header, four views, sheets, pill tab bar)
assets/css/style.css  monochrome styles
assets/js/app.js      all app logic (no dependencies)
manifest.json         PWA manifest
sw.js                 service worker (cache: my-archive-v5-3)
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
