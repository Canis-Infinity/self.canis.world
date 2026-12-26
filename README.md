# Self｜日常狀態與回診紀錄

私人使用的繁體中文日誌，部署網址 `https://self.canis.world/`，伺服器目錄 `/home/self.canis.world`，port `7347`。開放申請註冊。管理員核准註冊申請後，系統會寄送電子郵件到申請人的註冊信箱。恢復停用帳號時不會重寄。

## 功能

- Dashboard：期間平均心情、平均睡眠、記錄天數、心情變化、下次回診與近期紀錄。
- 情緒、睡眠、身體數據、用藥、自我反思的新增、查看、修改與刪除。
- 回診行事曆：七欄大型月曆，支援切換月份、回到今天、點日期新增與點事件編輯／刪除；欄位為標題、日期、想討論的事、上午診／下午診／晚診、看診號碼。
- 用藥紀錄：選擇早／中／晚／睡前，透過 Radio 選擇已服用／未服用，並記錄用藥後反應；不需填寫藥名與劑量。
- 自我反思：保留標題、日期時間、我的想法與選填圖片，不顯示反思題目、感謝的事與備註。
- 狀態紀錄都有日期時間，新增時預設當下；睡眠另記入睡與起床時間。回診只選日期與診別，不記錄時分。
- 五類狀態紀錄皆可選填圖片：JPEG／PNG／WebP，每張 5 MB，每筆 4 張；回診安排不提供附件欄位。
- 回診摘要：日期／關鍵字篩選、依類型整理，桌面列印或由瀏覽器另存 PDF，手機直接匯出 PDF，可包含圖片。下載與寄信的 PDF 由後端擷取摘要內容，以 PDFKit 產生繁中 A4 文件，保留分類、統計、分頁、圖片與可選取文字。瀏覽器列印仍套用網頁列印樣式，與 PDF 分頁可能不同。回診卡片可開啟回診日前 30 天摘要。
- JSON 匯出包含目前篩選結果與圖片 ID，不含圖片二進位檔；它是資料交換格式，並非完整備份。
- 淺色／深色／系統主題、Empty、Skeleton、Toast、自訂 404／500／離線頁面。
- 原生 shadcn/ui Base Sidebar 保留在共用版型，切換頁面只載入內容區；月曆與一般內容使用對應的詳細 Skeleton。表單錯誤使用中文 Toast。
- 登入可勾選「記住帳號」：持續記住信箱直到取消勾選或清除瀏覽器資料，不儲存密碼；登入工作階段與 debt／thrift 一樣為 7 天。舊版已儲存的紀錄不會因表單簡化而刪除。
- PWA 可安裝；只快取離線頁與圖示，不快取私人資料，不提供離線新增或同步。

時間以 UTC 儲存、裝置時區顯示。圖表和摘要只整理個人輸入，沒有醫療判讀功能。

## 帳號設定

「設定」以分頁區分提醒與帳號。帳號設定可修改名稱。變更密碼需輸入目前密碼並確認新密碼（至少 12 字元，最多 72 UTF-8 bytes），完成後所有裝置均須重新登入。登入、註冊與變更密碼欄位預設隱藏，眼睛按鈕可獨立顯示或隱藏。

## 開站提醒

側邊欄「設定」提供九個獨立開關，預設全關，自動儲存至帳號。登入或重新開啟網站時以一個 Dialog 列出提醒，站內換頁不重複。點選項目直接新增紀錄，取消回到清單，儲存後移除本次項目。「稍後再說」關閉本次提醒。

- 情緒、睡眠、自我反思、飲食、身體數據只看開關，已記錄仍會提醒。
- 用藥依裝置時間，只提示當下時段並預選時段。早上 06–12、中午 12–18、晚上 18–22、睡前 22–隔天 06。當日該時段有已服用或未服用紀錄就略過，睡前依早上 6 點換日。查詢失敗時提示自行核對。

本機啟動 17347 後執行 `node scripts/reminders-smoke.cjs` 和 `node scripts/account-smoke.cjs`，使用與總覽測試相同的 Chrome 及 API 攔截方式。

## 技術與元件來源

Next.js、React、TypeScript、Zod、Tailwind CSS v4、Prettier、lucide-react、nextjs-toploader、next-themes。

依指定指令初始化：

```sh
npx shadcn@latest init --preset b1Ymqvgiu --template next --pointer
```

Preset：Base UI / Nova / neutral / blue / Inter / lucide。`components/ui` 保留官方 CLI 輸出，Prettier 不修改此目錄；產品組合放在外層 components。沒有使用 Radix UI 或 React Aria。

- Date Picker 與 Time Picker：依 [shadcn 官方組合](https://ui.shadcn.com/docs/components/base/date-picker)，使用 Calendar、Popover、Button、Input type=time。
- File Upload：[Dice UI Base](https://diceui.com/docs/components/base/file-upload)，透過 `npx shadcn add @diceui/file-upload` 安裝。
- OG 圖以 Next ImageResponse 產生，PWA 圖示為向量圖形轉 PNG。

## 本機啟動

Node.js 24。backend 需先設定既有 `.env` 的 `MONGODB_CONNECT`，並啟動 MongoDB 與 backend。

```sh
cd backend
npm ci
npm run dev
```

另一個終端：

```sh
cd self
npm ci
cp .env.example .env.local
npm run dev
```

開啟 `http://localhost:7347`。若 Windows 保留了此 port，可用 `npx next dev -H 127.0.0.1 -p 17347` 作本機預覽；正式設定仍為 7347。

## 建立帳號（本機）

在 **backend** 目錄執行，並使用 backend 的 MongoDB 設定：

```sh
cd backend
npm run create-self-user
```

依序輸入名稱、電子郵件、密碼與確認密碼。密碼輸入隱藏，至少 12 字元且不得超過 72 bytes。若電子郵件已存在，會詢問是否重設密碼；重設後既有登入階段全部失效。

## 建立帳號（Docker／server）

先部署 backend 的程式更新並重新啟動 backend。既有容器名稱是 `backend_canis_world`：

```sh
docker restart backend_canis_world
docker exec -it backend_canis_world node scripts/create-self-user.js
```

或在 **backend 的 docker-compose.yml 所在目錄**使用 Compose：

```sh
docker compose exec backend node scripts/create-self-user.js
```

此指令是在 backend 容器執行，不是在 self 容器。不要把密碼放進 shell 參數或 commit。

## 部署 self

將 self 原始碼及 lockfile 放到 `/home/self.canis.world`，並同步本次 backend 修改。

```sh
cd /home/self.canis.world
docker compose up -d --build
docker compose logs -f self
```

Compose 使用 Node 24，安裝後建置再啟動。對外 port 7347，預設 backend 為 `http://host.docker.internal:7344`；若 backend 位址不同，在部署 `.env` 設定 `INTERNAL_API_BASE_URL`。

在現有 HTTPS Nginx vhost 中，使用下列反向代理設定；憑證設定沿用你的伺服器：

```nginx
client_max_body_size 20m;
location / {
    proxy_pass http://127.0.0.1:7347;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_http_version 1.1;
}
error_page 502 503 504 =503 /50x.html;
location = /50x.html {
    root /home/self.canis.world/public;
    internal;
}
```

Next API 代理只呼叫 backend，包含同源檢查、請求大小上限與 HttpOnly session cookie。資料和圖片儲存在既有 MongoDB 的 `self_*` collections，每次讀寫都依帳號檢查；API 回應 `no-store`。網站 metadata 與 robots 設為不索引，避免私人網站被搜尋引擎收錄。

備份請使用既有 MongoDB 備份流程，納入 `self_users`、`self_entries`、`self_images`；sessions 可重新登入重建。移除紀錄中的附件關聯不會立刻清除資料庫內圖片，避免破壞其他紀錄對同一圖片的參照。

## 檢查

```sh
# self
npm run typecheck
npm run format:check
npm run build
# backend
node node_modules/vitest/vitest.mjs run tests/self.test.js
```

UI 測試可使用獨立暫存 MongoDB：在 backend 設定 `SELF_E2E=1` 後執行 `node scripts/self-e2e-server.js`（API 17447）；self 設定 `INTERNAL_API_BASE_URL=http://127.0.0.1:17447`。測試帳號 `self@example.test`／`self-e2e-password` 僅存在於暫存資料庫，停止後即清除，不可用於正式環境。

- 各頁使用對應 Skeleton：登入表單、總覽統計與圖表、情緒／睡眠／身體／用藥／反思紀錄卡、回診月曆與分組回診摘要；路由切換、登入檢查及 API 載入均依頁面顯示，Sidebar 不參與 Skeleton。

- 回診摘要統一由「匯出報表」對話框確認日期、關鍵字、筆數與圖片選項，支援 PDF／JSON；桌面另提供列印，手機隱藏列印。
- 回診摘要可選擇「時間由新到舊」或「時間由舊到新」，預設時間由新到舊；切換排序回到第一頁，各分類內的紀錄與 PDF／JSON／列印均沿用所選時間順序。
- 回診摘要的每個分類皆有獨立分頁及每頁筆數，控制列位於各區塊底部，標題顯示該分類完整筆數；切換只重新載入該分類，套用或重設篩選時全部回到第一頁。統計與 PDF／JSON／列印仍涵蓋完整篩選結果。
- 回診摘要以 shadcn/ui Line Type Tabs 切換分類，手機可水平捲動分頁列；切換保留各分類的頁碼與每頁筆數。匯出時展開所有分類，PDF／JSON／列印不受目前選取分頁限制。
- 登入後各頁共用簡約 footer：桌面左側保留「慢慢記錄，不必完美。」，右側顯示「© 2026 Canis」及底線文字樣式的「回到最上方」，手機上下排列。Canis 連至 https://link.canis.world/；桌面與手機右下角皆提供中性色懸浮返回頂端按鈕，支援減少動態效果偏好，列印時隱藏。
- 總覽、各類紀錄、回診摘要與使用者管理的篩選區塊提供「套用」與「重設」。日期、關鍵字、排序或帳號狀態修改後，按「套用」（搜尋欄亦可按 Enter）才更新結果；紀錄頁回到第一頁，統計與匯出沿用已套用條件。「重設」立即恢復預設：最近 30 天、空白關鍵字、時間由新到舊；從回診開啟的摘要以該回診日期為基準，使用者管理恢復待核准帳號。
- 睡眠紀錄與平均睡眠以「hh 小時 mm 分鐘」顯示（例如「07 小時 05 分鐘」），取最接近的整分鐘；回診摘要、PDF 與列印沿用相同格式。
- PDF 與列印的心情、食慾紀錄卡保留 1mm 左側色條，其餘三邊使用 0.25mm 彩色邊框，搭配 2% 同色系淡背景，保留分數對應顏色與文字對比。

PDF 匯出需先部署 backend 最新版本，執行 `docker compose up -d --build --force-recreate` 載入內附的繁體中文字型；再更新 self。PDF API 需登入，僅可讀取本人附件，不連線至外部網站，報表不落地保存。

PDF 匯出的 JSON 請求上限為 20 MB，Next.js 代理、backend 與 Nginx 需同步設定。附件由 backend 讀取，產出的 PDF 不受此請求上限限制；單張圖片上傳仍為 5 MB。

- 總覽、各類紀錄與回診摘要預設每頁 10 筆，可選 10／20／50／100 筆，切換時回到第一頁，使用 shadcn/ui Pagination 與後端篩選。統計涵蓋完整區間；PDF／JSON／列印會在確認匯出時讀取完整篩選結果。月曆只取畫面日期範圍，CRUD 保留月份。
- 一般紀錄標題固定、不顯示標題欄位；新回診預設「身心科回診」。新增飲食紀錄：餐別（早餐／午餐／晚餐／宵夜／點心／飲料）、吃了或喝了什麼、食慾、備註與選填圖片；舊飲料欄位內容保留。
- 心情與食慾使用原生 Base UI Slider（表單維持原生主題樣式、兩端只顯示文字），皆為 1–10 整數（min=1、max=10、step=1，新紀錄預設 5 分）；卡片以紅色 #9F0712（1 分）至綠色 #016630（10 分）標示。平均值可包含小數，單筆紀錄不可。
- 舊心情資料需在 backend 執行 `node scripts/migrate-self-moods.js`；Docker：`docker exec backend_canis_world node scripts/migrate-self-moods.js`。1/2/3/4/5 轉成 1/3/6/8/10，保留原分數、日期、內容與附件，可安全重跑。

- 日期／時間使用 shadcn/ui DatePickerTime 組合（FieldGroup、Field、FieldLabel、Popover、Calendar、Input）；時間 step=1 支援秒，回診只有日期。

- Header 在桌面與手機皆固定於捲動視窗頂端，列印時隱藏。

Self 篩選區使用 shadcn/ui Range Picker 整合起訖日期，桌面雙月、手機單月、星期日為第一欄；日期與搜尋以響應式 Grid 排列，避免欄位重疊。
分頁控制在桌面以單行排列每頁筆數、顯示範圍及頁碼；手機分行顯示。

Self 總覽與回診摘要的統計卡片包含已記錄天數、平均心情、平均睡眠及平均食慾，皆搭配 icon；平均食慾依完整篩選區間計算，不受分頁影響。
身體數據置於飲食紀錄之後，Sidebar、新增選單、回診摘要、PDF、JSON 與 Skeleton 採用同一分類順序。

正式站 Nginx 設定範本：deploy/nginx.conf。502／503／504 直接由 Nginx 提供 public/50x.html，不依賴 Next.js 運行，且不快取錯誤頁。修改後先執行 nginx -t，再 reload。

## 2026-11-27 紀錄與圖片更新

編輯儲存以背景更新保留目前頁碼與清單位置。心情圖表支援當日、週、月：依日期區間的結束日定位，當日按小時、週／月按日計算平均；週從星期日開始，空白代表未記錄。
情緒日誌新增自傷傾向、自殺傾向（0–10 整數，0 為沒有）及該次時段的自傷／嘗試自殺有無。傾向新增時預設 0，移除額外記錄為 0 按鈕；有無行為仍可未填寫。舊紀錄不批次補值，PDF／JSON 同步保留。
圖片上傳沿用 Dice UI，提供照片卡片、排序與移除。清單使用 480px 縮圖，預覽 Dialog 使用 1600px 版本，支援方向鍵、觸控切換及張數；PDF 保留原圖。原圖與衍生圖皆須登入且核對擁有者，舊圖首次存取時補建縮圖。

## 複合圖表與錯誤頁修正

- 狀態圖表使用原版 shadcn Chart 與 Recharts 複合圖表，日／週／月顯示情緒、自傷、自殺折線及食慾長條，提供圖例與提示。缺值不當成 0，零分參與平均。
- Cloudflare 實測會替換原站 502 內容；Nginx 將上游 502／503／504 以 503 暫時無法服務提供自訂頁，附 Retry-After: 30 與 no-store，已透過正式網域驗證。
- Dialog 使用全站靜態遮罩，移除模糊及縮放動畫，避免合成層造成的閃爍，原版 UI 元件不修改。

## 篩選與卡片資訊分工

- 日期區間及搜尋條件同時套用清單、統計與狀態圖表。日／週／月只控制彙整粒度，單日區間的日圖按小時計算；週由星期日開始，邊界週月僅統計區間內資料。
- 七種紀錄卡片採單一分類標頭、重點內容與補充說明，移除重複分數與分母。自傷、自殺傾向和行為保留完整值，未填寫與零分明確區分。

PDF 與列印共用 A4 排版：四欄統計、清楚分類標題、緊湊紀錄卡片、統一中文字級與留白。移除摘要統計的分數分母，長文可跨頁且保留完整內容。

PDF 與列印上方四張統計卡片維持白底中性色；下方紀錄保留分類標題、圖示與邊框配色。心情及食慾標籤由紅至綠，自傷與自殺傾向反向顯示，文字與數值完整保留。

PDF 紀錄邊框與網頁一致：心情、食慾共用分數色階及 4px 左側框線；其他類型維持中性細框，不以分類色覆蓋分數顏色。

心情卡片統一將心情指數、自傷傾向、自殺傾向、自傷行為、自殺行為排列為 badge；感受、事件與備註分層顯示，網頁與 PDF 共用版面。行為欄位仍記錄該次日誌時段，自殺行為沿用原有嘗試自殺資料，不變更既有值。

指標 badge 採 shadcn 自訂色彩方式：淺色主題 50 底／700 字，深色主題 950 底／300 字；PDF 固定採柔和淺底深字。分數色系與傾向反向語意保留，卡片左框線不變。

## Self 註冊申請（2026-11-27）

- 登入頁提供申請註冊，填寫名稱、電子郵件、密碼及確認密碼；與 debt 相同，需管理員核准後才能登入。
- 管理員於 self「帳號審核」核准、拒絕或停用帳號；停用會撤銷登入階段。管理員不因此取得其他使用者紀錄。
- 首次部署需先執行 backend 的 `node scripts/migrate-self-registration.js`：既有伺服器建立帳號保留核准狀態，最早建立的既有帳號設為管理員；重跑不重設既有審核結果。之後才重啟後端開放註冊。

使用者管理頁與 debt 對齊：四種狀態統計、預設待核准、名稱／信箱搜尋、註冊時間、啟停切換及變更確認視窗；載入骨架同步更新。

## 趨勢與峰值總覽

總覽沿用原版 shadcn/ui Card、Chart、Tabs、Table、Dialog 與 Button；上方保留舊版四張圖示統計卡，桌面圖表雙欄、手機單欄。圖表讀取完整已套用日期／關鍵字的結果，不受近期紀錄頁碼影響。

- 心情、食慾、睡眠時長、睡眠品質及身體數據呈現平均趨勢；自傷／自殺傾向拆成獨立圖表，呈現各時段平均與高低範圍。心情、自傷傾向、自殺傾向、食慾與睡眠品質在時段內有高低落差時，以淡色區域呈現最低–最高範圍，不另加極值圓點；睡眠時長維持單純長條。
- Tooltip 分列平均、最低、最高、筆數。圖表標示「10 分制／5 分制」，分數值顯示「分」；統計卡與紀錄 badge 保留完整分母。睡眠時長維持小時／分鐘。
- 圖下最低／最高值可開啟對應原始紀錄，同值保留全部紀錄。無資料的圖表與系列不顯示；時間軸裁去前後空白，中間缺值不連線，零分照常保留。
- 總覽移除分數分布、心情與食慾波動、入睡與起床時間三張圖；原始紀錄保留。
- 日／週／月僅改變彙整粒度；單日日圖按小時、週從星期日開始，邊界只使用已篩選資料。

### 用藥紀錄與跨夜歸屬

- 僅「睡前」紀錄使用早上 6 點換日：例如 2026/12/06 02:30 歸於 2026/12/05，表內顯示「翌日 02:30」。06:00 起歸當天，其餘用藥時段保留原日期。
- 不修改原始時間或狀態。每筆分開顯示「已服用／未服用」及實際時刻，不合併成勾選次數、不使用星號。只列有紀錄日期與時段，預設開啟最新一頁。
- 睡眠僅供核對，不再決定歸屬日期。讀取篩選區間前後各兩天、不套用文字搜尋的睡眠紀錄；紀錄時間之後 4 小時內若只有一筆有效入睡紀錄，明細顯示該次入睡與起床時間；沒有或多筆候選皆明確說明。補充睡眠不混入圖表統計。

資料彙整回歸檢查：`node scripts/trend-data.test.cjs`。瀏覽器測試：本機啟動 17347 後執行 `node scripts/dashboard-smoke.cjs`（使用 Self 開發依賴 puppeteer-core 與 Windows Chrome；測試攔截 API，不存取正式個人紀錄）。

睡眠品質趨勢僅呈現有紀錄的時段，不替未填日期產生空點；未記錄不代表沒有睡覺。其他趨勢仍保留區間內缺值。用藥表、紀錄清單與回診摘要共用 shadcn/ui Pagination。頁碼、上一頁與下一頁使用按鈕，保留目前頁碼標示與首尾停用狀態。換頁時不改變網址，也不會觸發全站載入進度條。

圖表順序固定為：心情趨勢、自傷傾向、自殺傾向、睡眠時長、食慾趨勢、睡眠品質趨勢、用藥紀錄；身體數據有紀錄時接在其後。自傷／自殺傾向使用 0–10 刻度，保留各自的行為紀錄入口，零分與缺值分開處理。

回診摘要可選擇「寄送到 Email」，將目前篩選和圖片設定產生的 PDF 寄到本人帳號信箱。寄信版會壓縮圖片，附件上限為 28 MB。若附件過大，可縮短區間、取消包含圖片或改下載原畫質 PDF。Toast 顯示寄信服務是否接受請求，實際送達以收件匣為準。

## 操作通知

使用 [shadcn Base UI Toast](https://ui.shadcn.com/docs/components/base/toast)。單次提示使用 `toast.add`，非同步操作使用 `toast.promise` 在同一則通知中呈現進度和結果。失敗時 Promise 仍會拒絕，呼叫端須處理失敗並保留可重試的狀態。

## 正式映像維護

使用 Docker BuildKit 與 Node.js 24 多階段建置。開發與更新相依套件沿用 npm，只提交 package-lock.json。Docker 以固定摘要的 Bun 1.5.0 讀取 npm 鎖檔，使用 --frozen-lockfile 與 --ignore-scripts 安裝，不執行相依套件的安裝腳本。專案建置腳本由 Node.js 執行。正式容器不包含 Bun。更新程式後執行 `docker compose up -d --build`。更新基底時核對 Dockerfile 的版本及 SHA-256，執行 `docker compose build --pull --no-cache` 再執行 `docker compose up -d`，確保 Alpine 安全更新重新套用。正式映像不含 npm，請在有 npm 的建置環境執行 `npm audit`。

映像只帶入 Next.js standalone 伺服器和靜態資源，以非 root 帳號執行。部署後驗證首頁與靜態資源。
