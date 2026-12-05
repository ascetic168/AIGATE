# AIGATE

**English** · **繁體中文** · [简体中文](README.zh-CN.md)

![Release](https://img.shields.io/github/v/release/ascetic168/AIGATE)

**企業 AI 流量的安檢關卡——每一筆請求都經過驗證，每一份機密文件都植入隱形浮水印，每一次外洩都能追溯源頭。**

## 為什麼需要 AIGATE

你的團隊每天都在和 LLM 供應商對話——透過聊天介面、編程代理（coding agent）、內部程式。每一場對話都可能把機密文件帶出公司，一次複製貼上就夠了。

AIGATE 是員工（及其 AI 代理）與所有 LLM 供應商之間唯一且強制的閘道，建立在兩項承諾之上：

1. **機密內容出不了這道關卡。** 每一筆對外請求都會被檢查；被標記為機密的內容無法送達外部供應商。把機密資料複製貼上，就不可能透過 AIGATE 上傳到外部雲端——嘗試在關卡就被擋下，並通知你的資安團隊。
2. **機密文件帶著看不見的證據。** 被標記的文件內含隱藏簽章，將每一份副本連結到來源文件與其指定收受者。若資料經由其他管道外洩，該證據可識別來源文件、追蹤外洩管道與涉案人員，並支持你對該資料的所有權主張。

## 你將獲得

- 🔒 **文字、文件與影像的隱形浮水印**——浮水印內容在使用上無法察覺：文字讀起來一模一樣，Office 文件開起來一模一樣，影像看起來一模一樣。然而一旦文件外洩——被貼進公開聊天機器人、被轉寄給競爭對手——浮水印就能識別文件，以及這份文件當初發給了誰。
- 🛡️ **在閘道攔截外洩**——每一筆對外請求都會被檢查。流向外部供應商的機密資料在離開前就被擋下；資安團隊會自動收到通知。
- 🔑 **金鑰留在公司手裡**——使用者永遠看不到供應商 API 金鑰。AIGATE 集中保管並在伺服器端注入金鑰，並將每一 token 的用量歸因到特定人員。
- 🧭 **一套原則，適用所有路由**——內部 LLM 與外部供應商在同一端點之後共存：機密工作自由流向內部模型；對外路由依原則保持乾淨。
- 🖥️ **即插即用整合**——既有的 OpenAI 相容 SDK、編程代理、聊天前端只需改一個網址即可接入。不必改程式、不必申請新帳戶、沒有用戶端金鑰。
- 👁️ **消費者 AI 網站納入監看（watch plane）**——消費者 AI 聊天網站（ChatGPT、Claude、Gemini 網頁版）從全面封鎖轉為受監看的窄道：經監看代理送出的請求以同樣的機密標記偵測檢查，命中即阻斷並留存證據、發出警示；未命中的請求只留下中介資料；監看清單以外的流量一律盲轉送——不解密、不儲存。
- ⚙️ **單一套件部署**——一個執行檔承載完整服務，網頁管理主控台資產隨附於同一套件（選用的監看平面代理一併附上）。提供 Windows、Linux（x64 與 ARM64）、macOS（Intel 與 Apple Silicon）預建二進位檔。

## 整體架構

```mermaid
graph LR
    UI[網頁聊天] --> AUTH
    AG[編程代理] --> AUTH
    APP[內部程式] --> AUTH
    subgraph SG["AIGATE 閘道"]
        AUTH[驗證身分] --> INSPECT[檢查機密內容]
        INSPECT --> ROUTE[依原則路由]
    end
    ROUTE --> INT[內部 LLM<br/>機密工作照常流通]
    ROUTE --> EXT[外部供應商<br/>機密內容遭阻斷]
    SG -. 稽核紀錄與警示 .-> SEC[資安團隊]
```

## 開始使用

1. **下載**——從 [Releases](https://github.com/ascetic168/AIGATE/releases) 取得你平台的二進位檔。
2. **初始化**——`aigate init` 建立資料庫、管理員帳戶與預設路由原則。
3. **啟動**——`aigate serve` 啟動閘道與管理主控台。
4. **接入**——將任何 OpenAI 相容的用戶端或代理指向閘道；從管理主控台簽發金鑰。

macOS 二進位檔未經簽署：首次啟動請右鍵 →「開啟」。每個 Release 都附 `SHA256SUMS.txt` 供驗證下載。

完整指南見 [docs/](docs/zh-TW/introduction.md)：**[簡介](docs/zh-TW/introduction.md)** · **[安裝](docs/zh-TW/installation.md)** · **[設定](docs/zh-TW/configuration.md)** · **[維護](docs/zh-TW/maintenance.md)**。

## 平台支援

| 平台 | 套件 |
|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` |
| Windows x64（安裝程式，支援 GPO/Intune） | `aigate-<ver>-x86_64-windows.msi` |
| Linux x64（靜態連結） | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` |
| Linux ARM64（靜態連結） | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` |

每個壓縮檔內含閘道執行檔、兩個 CLI 工具、選用的監看平面代理（`aigate-watch`）與管理主控台資產（`web/dist`）。請在解壓後的套件資料夾內執行 `aigate serve`（MSI 版：工作目錄為 bin 資料夾），主控台才會一併提供。

## 誠實的邊界

機密標記涵蓋外洩量最大的途徑——把內容複製到其他應用程式與聊天機器人。監看平面涵蓋受管理裝置瀏覽器上的消費者 AI 網站；會固定憑證（certificate pinning）的桌面/行動應用程式，以及未受管理的裝置（BYOD），設計上就在其能力範圍之外。它是縱深防禦（defense in depth）策略中的一層，與文件靜態加密、對外連線控管與安全政策並行。如同所有控制手段，它有邊界；AIGATE 不宣稱絕對防護。

## 授權

AIGATE 為專有軟體——保留一切權利，詳見 [LICENSE](LICENSE)。本專案原始碼未公開；提供預建二進位檔供評估與授權部署。授權洽詢請透過 GitHub 與維護者聯繫。
