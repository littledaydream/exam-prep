# 國考準備器 PWA 部署說明（給部署者 / Codex）

## 這是什麼
純靜態網站（HTML + CSS + JS + JSON + 圖片），沒有後端、沒有資料庫、不需要建置步驟。
作答紀錄存在使用者瀏覽器的 localStorage。

## 要上傳的內容
整個 `app/` 資料夾（約 13 MB、233 個檔案），**不含** `DEPLOY.md` 也可以。

```
app/
  index.html  app.js  app.css  sw.js  manifest.webmanifest
  icons/      PWA 圖示
  data/       題庫 JSON（index.json + 每科一個檔）
  fig/        看圖題的圖（每題一張，從原卷裁出）
```

## 必要條件
1. **必須是 HTTPS**（service worker 與「加到主畫面」需要）。
2. 可放在網域根目錄或任何子路徑（例如 `https://example.com/exam/`）；程式全部使用相對路徑。
   - 放在子路徑時，網址結尾要有 `/`（例如 `/exam/` 而不是 `/exam`），否則相對路徑會錯。
3. `sw.js` 必須和 `index.html` 放在同一層（決定 service worker 的作用範圍）。

## 建議的伺服器設定
| 路徑 | Cache-Control | 原因 |
|---|---|---|
| `sw.js` | `no-cache` | 讓瀏覽器每次都檢查新版 service worker |
| `index.html`, `app.js`, `app.css`, `manifest.webmanifest` | `no-cache` 或短時間 | App 已自行快取，更新才會即時 |
| `data/index.json` | `no-cache` | 內含版本號，App 每次先向伺服器確認 |
| `data/*.json`（其他） | `max-age=31536000` | App 以 `?v=版本號` 取檔，內容變動時網址會變 |
| `fig/*.jpg`, `icons/*` | `max-age=31536000, immutable` | App 以 `?h=雜湊` 取圖，重裁後網址會變 |

MIME type：`.webmanifest` → `application/manifest+json`（多數主機已內建）。
不需要任何 rewrite 規則（App 用 `#/` 路由）。

## 更新題庫或詳解時
1. 在專案根目錄執行：`python3 tools/build_app_data.py`（重新產生 `app/data/` 與 `app/fig/`）
2. 若有改 `app.js` / `app.css` / `index.html`：把 `sw.js` 第二行的 `VERSION` 加一（例如 `v5` → `v6`）
3. 重新上傳 `app/`

## 上線後檢查
- 用手機開網址 → 瀏覽器選單出現「加到主畫面／安裝 App」
- Chrome DevTools → Application → Manifest 無錯誤、Service Workers 顯示 activated
- 開啟一科、點「下載全部題庫」後切成離線，仍能作答

## 內容來源聲明（頁面已顯示）
題目與答案來自考選部考畢試題（著作權法第 9 條，考試試題不得為著作權標的）。
詳解為 AI 協助撰寫，標示「待審核」者尚未經專業審查。
