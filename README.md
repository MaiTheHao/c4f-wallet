# My Wallet - AI Orchestrator

Dự án nghiên cứu khả năng của **AI** trong vai trò bộ não điều phối logic nghiệp vụ (Orchestrator) thay thế cho các luồng xử lý code truyền thống trong quản lý tài chính cá nhân.

---

## Mục lục
- [Giới thiệu](#giới-thiệu)
- [Vì sao dùng Gemini Decision model thay vì LLM](#vì-sao-dùng-gemini-decision-model-thay-vì-llm)
- [Kiến trúc AI Orchestrator](#kiến-trúc-ai-orchestrator)
- [Quy trình xử lý dữ liệu](#quy-trình-xử-lý-dữ-liệu)
- [Tính năng chính](#tính-năng-chính)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cấu trúc thư mục](#cấu-trúc-thư-mục)
- [Chạy bằng Docker (dev & prod)](#chạy-bằng-docker-dev--prod)
- [Triển khai lên Vercel](#triển-khai-lên-vercel)
- [Hướng dẫn cài đặt](#hướng-dẫn-cài-đặt)
- [Kiểm thử & kiểm tra chất lượng](#kiểm-thử--kiểm-tra-chất-lượng)
- [Gherkin User Cases & Playwright E2E](#gherkin-user-cases--playwright-e2e)
- [Biến môi trường](#biến-môi-trường)
- [Triết lý thiết kế UI UX](#triết-lý-thiết-kế-ui-ux)

---

## Giới thiệu
Dự án tập trung vào việc dùng **AI** để hiểu và phân loại giao dịch tài chính cá nhân từ ngôn ngữ tự nhiên tiếng Việt, nhưng **không dùng LLM để sinh văn bản hay JSON tự do**. Thay vào đó, hệ thống dùng **Google Gemini Decision models** (`gemini-decision-2`, Decisions API, `v1beta`) để trả lời các câu hỏi phân loại có cấu trúc (`noul` xác suất đúng/sai, `choice` phân phối xác suất trên các lựa chọn), rồi **ghép các quyết định đó bằng code tất định** cùng một parser VND thuần TypeScript.

Mọi phản hồi cho người dùng là các template cố định; mọi giao dịch chỉ được tạo khi vượt qua đủ các cổng tin cậy. Model không sinh output token nào, không thể tự bịa cấu trúc JSON, và không bao giờ được phép tự động ghi giao dịch.

## Vì sao dùng Gemini Decision model thay vì LLM
- **Câu hỏi định kiểu thay vì văn bản tự do**: Decisions API nhận một `input` chung và một bộ câu hỏi cố định phía server:
  - `noul` (đúng/sai): trả xác suất `noul` trong `[0,1]` (model Decision 2 hỗ trợ đầy đủ khoảng này) kèm `confidence`.
  - `choice`: trả một `choice` cùng `probabilities` cho từng option ASCII và `confidence`.
  - Ở dự án này, ba câu hỏi là `intent` (`noul`), `tx_type` (`choice`: `expense`/`income`), `tx_category` (`choice`: 23 option ASCII, gồm catch-all `khac` ánh xạ tới `Khác`). Không có score question.
- **Một lượt đọc input, chấm điểm song song/độc lập**: model đọc input một lần (one forward pass) và đánh giá từng câu hỏi độc lập trên cùng dữ liệu; các câu hỏi không thấy key nội bộ, còn input người dùng chỉ là dữ liệu không tin cậy, không bao giờ được chèn vào instructions/criteria/option keys.
- **Xác suất hiệu chuẩn + confidence**: quyết định là xác suất có thể kiểm tra bằng Zod (giá trị hữu hạn trong `[0,1]`, tổng xác suất ±0.02 quanh 1, confidence khớp xác suất top ±0.02, `choice` phải là argmax), không phải văn bản cần đoán parse.
- **Không sinh output token / độ trễ thấp**: Decisions API không sinh văn bản, không có free-form JSON để "ảo giác", tiết kiệm output token và cho kết quả nhanh, ổn định.
- **Ghép quyết định bằng code tất định**: model chỉ trả tín hiệu; `ChatAnalysisService` kết hợp từng cổng bằng `if`/ngưỡng cố định:
  - `intent` (scope): `noul >= 0.80` → chấp nhận là giao dịch; `noul <= 0.20` → không phải giao dịch; vùng giữa (`0.201..0.799`) → hỏi lại `AMBIGUOUS_INTENT`.
  - `tx_type`: xác suất top `>= 0.80`; thấp hơn → `UNCLEAR_TYPE`.
  - `tx_category`: xác suất top `>= 0.70`; riêng catch-all `khac` (→ `Khác`) phải `>= 0.85`; thấp hơn → `UNCLEAR_CATEGORY`. Không có fallback tự động về `Khác`.
  - Parser VND tất định tách số tiền/mô tả/ngày; guard chống prompt injection và guard mâu thuẫn từ khóa thu nhập/chi tiêu; mọi trường hợp mơ hồ, thiếu tin cậy, sai ngày, mâu thuẫn, thiếu mô tả hoặc không hợp lệ đều trả câu trả lời làm rõ và **không tự tạo giao dịch**.
- **Văn bản do code tạo**: câu trả lời làm rõ, thông báo lỗi và thông báo thành công đều là template cố định (`CHAT_REPLIES`, `formatSuccessMessage`), không do model sinh ra.

## Kiến trúc AI Orchestrator
Hệ thống được xây dựng dựa trên các tiêu chuẩn thiết kế cấp Enterprise nhằm đảm bảo tính ổn định và khả năng mở rộng:

1. **Orchestrator Pattern**: `ChatOrchestrator` chỉ phụ thuộc `ChatAnalyzer` và `Pick<TransactionService, 'create'>`. Nó nhận kết quả phân tích tất định từ `ChatAnalysisService`; chỉ khi `is_transaction && transaction` mới gọi `TransactionService.create` đúng một lần rồi định dạng thông báo thành công; ngược lại trả reply template hoặc fallback. Lỗi được truyền theo quy ước error-first.
2. **Decisions API Client**: `DecisionService` dùng `@google/genai` gọi `ai.decisions.create` với `apiVersion: 'v1beta'`, model lấy từ `GOOGLE_AI_MODEL` (mặc định `gemini-decision-2`, phải khớp `gemini-decision-<số>`), câu hỏi cố định và request options đúng `{ timeout_ms: 10000, retries: { strategy: 'none' } }` để đảm bảo một lần gọi, không retry, có timeout 10 giây. Response được validate chặt bằng Zod; lỗi SDK/timeout/safety được ánh xạ sang thông báo an toàn và log tối thiểu (không lộ key, input hay body).
3. **ChatAnalysisService**: trim input → rỗng trả `MISSING_AMOUNT`; injection guard tất định (fold dấu/không dấu, lowercase, chuẩn hóa khoảng trắng) trả `INJECTION` mà không gọi API; gọi `DecisionService.evaluate`; áp cổng `intent` → chạy parser VND → cổng `tx_type` → conflict guard từ khóa → cổng `tx_category`/catch-all → sinh draft giao dịch hoặc reply làm rõ. Service không bao giờ ghi DB và không ném lỗi ra ngoài.
4. **Deterministic VND Parser**: `src/lib/utils/transaction-parser.ts` hiểu các đơn vị `k`, `nghìn`, `ngàn`, `tr`, `triệu`, `tỷ`, `tỉ`, `đ`, `đồng`, `vnd`, dấu phân tách nghìn/thập phân, bắt buộc số tiền nguyên trong `[1, 1_000_000_000_000]` VND (từ chối âm, 0, phân số, tràn số, nhiều số tiền mơ hồ). Mô tả được làm sạch (bỏ số tiền/ngày/giờ, bỏ ký tự điều khiển, gộp khoảng trắng, tối đa 200 ký tự, không được rỗng). Vì schema không có trường ngày, chỉ hôm nay/không ghi ngày/giờ trong ngày được chấp nhận; ngày tương lai/quá khứ trả `DATE_NOT_SUPPORTED`.
5. **Data Boundary Safety**: Request body được Zod validate (trim, độ dài 1..1000 ký tự) trước khi khởi tạo service; response Decisions được Zod validate; mọi lỗi trả envelope `{success:false,error}` với thông báo tiếng Việt an toàn (HTTP 400 cho JSON/body không hợp lệ, HTTP 500 cho lỗi provider/hệ thống). Envelope thành công `{success:true,data:{reply}}`, CORS và `OPTIONS` được giữ nguyên.

## Quy trình xử lý dữ liệu
Dưới đây là sơ đồ trình tự thể hiện cách một yêu cầu từ người dùng được xử lý thông qua hệ thống Decisions + code tất định (không có AI sinh văn bản):

```mermaid
sequenceDiagram
    participant User as Người dùng
    participant App as Frontend (Next.js)
    participant API as POST /api/v1/chat
    participant Chat as ChatAnalysisService
    participant Parser as VND Parser (tất định)
    participant Decision as DecisionService
    participant Gemini as Gemini Decisions API (gemini-decision-2)
    participant DB as TransactionService (MongoDB)

    User->>App: Nhập "Ăn phở 50k"
    App->>API: POST { message }
    API->>API: Parse JSON + Zod body (1..1000 ký tự)
    alt JSON/body không hợp lệ
        API-->>App: 400 { success:false, error }
    else Hợp lệ
        API->>Chat: analyzeRequest(message)
        Chat->>Chat: Injection guard (không gọi API nếu phát hiện)
        Chat->>Decision: evaluate(trimmed message)
        Decision->>Gemini: ai.decisions.create({ model, input, questions }, { timeout_ms:10000, retries:{strategy:'none'} })
        Gemini-->>Decision: answers: intent (noul), tx_type (choice), tx_category (choice)
        Decision->>Decision: Zod validate responses (bounds/sum/confidence/argmax)
        Decision-->>Chat: DecisionEvaluation
        Chat->>Parser: parseTransactionMessage(input)
        Parser-->>Chat: { amount, description } hoặc lý do lỗi
        Chat->>Chat: Cổng tin cậy + conflict guard + map key -> enum
        alt Không qua cổng / cần làm rõ
            Chat-->>API: { is_transaction:false, reply: template }
            API-->>App: 200 { success:true, data:{ reply } }
        else Giao dịch hợp lệ
            Chat-->>API: { is_transaction:true, transaction, reply:null }
            API->>DB: create(transaction) (một lần)
            DB-->>API: Đã lưu
            API-->>App: 200 { success:true, data:{ reply: xác nhận } }
        end
    end
    App-->>User: Hiển thị phản hồi
```

Lỗi provider/timeout/phản hồi Decisions sai schema: `DecisionService` trả lỗi an toàn theo error-first, `ChatAnalysisService` không tạo giao dịch, route trả HTTP 500 `{success:false,error}`; không retry, không lộ chi tiết nội bộ hay khóa API.

## Tính năng chính
- **Gemini Decisions Classification**: Phân loại phạm vi giao dịch, loại thu/chi và 23 danh mục tiếng Việt thông qua câu hỏi `noul`/`choice` có xác suất và confidence.
- **Deterministic VND Parsing**: Hiểu số tiền tiếng Việt như `50k`, `25.000đ`, `1,5tr`, `500 nghìn`, `15 triệu`, `2 tỷ`; tự động tách mô tả và xử lý chính sách ngày.
- **Confidence Gates & Clarification**: Không tự tạo giao dịch khi low confidence, xác suất chia đều, thiếu/mơ hồ số tiền hoặc mô tả, ngày không hỗ trợ, mâu thuẫn thu/chi; trả câu hỏi làm rõ cố định.
- **Prompt-injection Guard**: Chặn các yêu cầu bỏ qua quy tắc, giả mạo system/JSON payload trước khi gọi Decisions API.
- **Robust Exception Handling**: Zod validation, error-first, thông báo lỗi tiếng Việt an toàn, timeout 10 giây và không retry, không lộ secret.
- **Real-time Processing**: Lưu giao dịch và cập nhật trạng thái ví ngay lập tức sau khi xác nhận.
- **Bento Dashboard hiện đại**: 4 thẻ KPI (Số dư thực, Tổng thu, Tổng chi, Tỷ lệ tiết kiệm), biểu đồ Tổng quan/Danh mục kèm Top danh mục chi tiêu, Light/Dark mode không nháy màn hình (no FOUC), chế độ ẩn số tiền (Privacy Mode) và Toast/ConfirmDialog nội bộ.
- **Quản lý giao dịch đầy đủ**: Thêm/sửa giao dịch thủ công có validate inline, xóa đơn/xóa hàng loạt, xuất CSV UTF-8 (có BOM, chống formula injection), bảng desktop + card mobile có thao tác Sửa/Xóa.
- **Lọc, tìm kiếm & sắp xếp inline**: Tìm kiếm debounce 300ms, lọc theo loại, 23 danh mục, dòng thời gian (Hôm nay/Tuần/Tháng/Tùy chọn) và sắp xếp theo thời gian/số tiền; mọi bộ lọc đồng bộ Bảng, KPI và biểu đồ.
- **Trợ lý AI nâng cấp**: Quick-prompt chips, xóa hội thoại, hiển thị giờ gửi, bộ đếm ký tự, tự động cuộn và đồng bộ Summary + Bảng sau khi tạo giao dịch.

## Công nghệ sử dụng
- **Frontend/Backend**: Next.js 15 (App Router), React 19, TypeScript.
- **Styling**: TailwindCSS 4 (class-based Dark Mode), Lucide React (Icons), Chart.js + react-chartjs-2, font Plus Jakarta Sans & JetBrains Mono; Toast/ConfirmDialog nội bộ thay SweetAlert2 trong UI mới.
- **Decision Engine**: Google Gemini Decisions API (`gemini-decision-2`, `v1beta`) qua `@google/genai` >= 3.12.
- **Deterministic Parsing**: TypeScript thuần (VND parser, không phụ thuộc model).
- **Database**: Mongoose (MongoDB).
- **Validation**: Zod (Runtime Type Check).
- **Testing**: Vitest (`tests/`, chạy offline không cần API key/network/MongoDB) và Playwright E2E (`e2e/specs/`, mock API stateful, không cần DB/Gemini key).
- **Runtime**: Node.js >=22 (yêu cầu bởi `@google/genai` 3.12), pnpm.

## Cấu trúc thư mục
```bash
src/
├── app/               # Next.js App Router (Pages & API Routes, gồm POST /api/v1/chat)
├── components/        # UI Components (ChatInterface, TransactionTable, v.v.)
├── context/           # React Context (Quản lý State tập trung)
├── hooks/             # Custom Hooks (useTransactions, useChat, v.v.)
├── lib/
│   ├── services/      # ChatOrchestrator, ChatAnalysisService, DecisionService, TransactionService, ResponseService, API Services
│   ├── repositories/  # Data Access Layer (Kết nối Database)
│   ├── models/        # Mongoose Schemas & TypeScript Types
│   ├── context/       # Zod request validation & bộ câu hỏi Decisions cố định
│   ├── const/         # Ngưỡng tin cậy, giới hạn, hằng số model/API
│   └── utils/         # Deterministic VND parser & helper functions
└── app.config.ts      # Cấu hình hệ thống tập trung
tests/                 # Vitest suites (request, questions, parser, decision service, chat analysis, orchestrator, route, transaction API, CSV)
e2e/
├── features/          # Gherkin User Cases thuần (.feature) — tài liệu đặc tả 21 user cases @UC-01..@UC-21
├── fixtures/          # mock-api.ts — stateful Playwright network mock cho toàn bộ /api/v1/*
├── specs/             # Playwright specs đối chiếu 1-1 với Gherkin tags
└── scripts/           # verify-gherkin-traceability.mjs — kiểm tra khớp tag Gherkin ↔ Playwright
```

## Chạy bằng Docker (dev & prod)
Dự án có sẵn hai stack Docker Compose: **dev** để phát triển nhanh với hot reload và **prod** để chạy bản build standalone tối ưu. Cả hai stack đều tự khởi động **MongoDB 7 đi kèm** (`mongo:7`) với volume persistent và healthcheck; ứng dụng mặc định kết nối tới `mongodb://mongo:27017/c4f_wallet`, nên **không cần cài MongoDB bên ngoài** và **không bắt buộc phải có file `.env`** để khởi động. Compose vẫn tự động đọc file `.env` trên host (nếu có) để ghi đè các giá trị mặc định.

### Chuẩn bị biến môi trường
```bash
cp .env.example .env
# Mở .env và điền GOOGLE_AI_STUDIO_API_KEY để dùng chat AI.
# MONGODB_URI có thể để trống/không đặt: mặc định dùng MongoDB đi kèm trong Compose.
```
- `GOOGLE_AI_STUDIO_API_KEY`: tùy chọn để khởi động; nếu chưa điền, chat API trả lỗi an toàn "chưa cấu hình khóa API" thay vì crash. Các API giao dịch và giao diện vẫn hoạt động bình thường với MongoDB đi kèm.
- `MONGODB_URI`: mặc định `mongodb://mongo:27017/c4f_wallet` (service `mongo` trong cùng compose network). Không cần trỏ ra MongoDB bên ngoài.
- `GOOGLE_AI_MODEL`: mặc định `gemini-decision-2`.
- `NEXT_PUBLIC_API_BASE_URL`: mặc định `http://localhost:3000`.
- `PORT`: cổng host (mặc định `3000`); trong container app luôn lắng nghe cổng `3000`.

### Chế độ phát triển (dev, hot reload)
```bash
# Build image dev và chạy stack (app + mongo), log trực tiếp
docker compose -f compose.dev.yaml up --build

# Hoặc chạy nền
docker compose -f compose.dev.yaml up -d --build
docker compose -f compose.dev.yaml logs -f app
docker compose -f compose.dev.yaml ps

# Dừng stack (giữ volume dữ liệu)
docker compose -f compose.dev.yaml down

# Dừng và xóa toàn bộ volume (mongo data, node_modules, .next)
docker compose -f compose.dev.yaml down -v
```
- Stack tên `c4f-wallet-dev`; app dùng target `dev`, bind mount `.:/app` để hot reload khi sửa source, với volume riêng cho `/app/node_modules` và `/app/.next` để không bị ghi đè bởi thư mục host.
- Lệnh chạy: `pnpm dev --hostname 0.0.0.0` (Next.js Turbopack, cổng `3000`).
- `app` chờ `mongo` ở trạng thái `healthy` (`depends_on` + healthcheck `mongosh ping`) trước khi khởi động.

### Chế độ production (prod, standalone)
```bash
# Build image production (multi-stage, output standalone) và chạy nền
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml ps
docker compose -f compose.prod.yaml logs -f app

# Dừng stack (giữ volume dữ liệu)
docker compose -f compose.prod.yaml down

# Dừng và xóa toàn bộ volume (mongo data)
docker compose -f compose.prod.yaml down -v
```
- Stack tên `c4f-wallet-prod`; app dùng target `runner` (Next.js standalone, user không phải root `nextjs`, `NODE_ENV=production`, `HOSTNAME=0.0.0.0`, `PORT=3000`, `restart: unless-stopped`, healthcheck gọi `GET /`).
- MongoDB chỉ truy cập được trong mạng nội bộ của Compose (không publish cổng `27017` ra host), dữ liệu lưu trong volume `mongo_data`.
- Build production cần dummy `MONGODB_URI` (đã đặt sẵn trong Dockerfile builder vì `database.ts` kiểm tra biến này lúc build) và nhận build-arg `NEXT_PUBLIC_API_BASE_URL` (mặc định `http://localhost:3000`). Không có secret nào được nhúng vào image.

### Cổng tùy chỉnh & build-arg
```bash
# Đổi cổng host sang 4000 (app trong container vẫn nghe 3000)
PORT=4000 docker compose -f compose.prod.yaml up -d --build

# Đổi NEXT_PUBLIC_API_BASE_URL lúc build production (Next.js inline biến NEXT_PUBLIC_* vào bundle)
NEXT_PUBLIC_API_BASE_URL=https://wallet.example.com \
  docker compose -f compose.prod.yaml up -d --build
```
Có thể đặt `PORT` và `NEXT_PUBLIC_API_BASE_URL` trong file `.env` ở root repo thay vì truyền trực tiếp. Vì `NEXT_PUBLIC_API_BASE_URL` được inline lúc build, cần **rebuild image** sau khi đổi giá trị này (và nên thêm `--no-cache` nếu muốn chắc chắn không dùng cache layer cũ).

### Rebuild & kiểm tra
```bash
# Sau khi đổi package.json/pnpm-lock.yaml hoặc source: rebuild image
docker compose -f compose.prod.yaml up -d --build
docker compose -f compose.prod.yaml build --no-cache

# Kiểm tra nhanh
curl -I http://localhost:3000/
curl "http://localhost:3000/api/v1/transactions?page=1&limit=5"
curl -X POST http://localhost:3000/api/v1/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Ăn phở 50k"}'
```
- Giao diện: [http://localhost:3000](http://localhost:3000) (hoặc `http://localhost:${PORT}` nếu đổi cổng host).
- Healthcheck app gọi `GET /` và mong đợi HTTP 200; xem trạng thái bằng `docker compose -f compose.dev.yaml ps` hoặc `docker compose -f compose.prod.yaml ps`.
- API giao dịch: `GET /api/v1/transactions?page=1&limit=5` đọc/ghi trực tiếp vào MongoDB đi kèm; `POST /api/v1/chat` cần `GOOGLE_AI_STUDIO_API_KEY` trong `.env` để trả kết quả phân tích (khi chưa có key sẽ trả JSON lỗi an toàn thay vì crash).

## Triển khai lên Vercel
Repo đã có sẵn `vercel.json` và cấu hình tương thích Vercel:
- `vercel.json`: framework Next.js, `installCommand: pnpm install --frozen-lockfile`, `buildCommand: pnpm build`, region `sin1` (Singapore).
- `next.config.ts`: tự bỏ `output: "standalone"` khi phát hiện biến môi trường `VERCEL` (vẫn giữ standalone cho Docker/self-host).
- Route API `/api/v1/chat` và `/api/v1/transactions` chạy Node.js runtime với `maxDuration = 30` (đủ cho timeout Decisions API 10 giây + cold start).
- `src/lib/database.ts`: cache kết nối Mongoose trên `globalThis` để tái sử dụng giữa các invocation trong serverless function.

### 1. Chuẩn bị dịch vụ ngoài
- **MongoDB Atlas**: tạo cluster, database user và lấy connection string dạng `mongodb+srv://...`. Vào **Network Access** cho phép truy cập từ Vercel (ví dụ `0.0.0.0/0` cho môi trường demo, hoặc IP ranges của Vercel). Không dùng `mongodb://localhost` vì Vercel không chạy MongoDB local.
- **Google AI Studio**: lấy API key cho `GOOGLE_AI_STUDIO_API_KEY` (chỉ đặt phía server, không dùng tiền tố `NEXT_PUBLIC_`).

### 2. Cấu hình biến môi trường trên Vercel
Thêm các biến sau cho cả **Production**, **Preview** (và **Development** nếu dùng `vercel dev`):

| Biến | Giá trị |
| :--- | :--- |
| `MONGODB_URI` | Connection string MongoDB Atlas |
| `GOOGLE_AI_STUDIO_API_KEY` | API key Gemini Decisions |
| `GOOGLE_AI_MODEL` | `gemini-decision-2` |
| `NEXT_PUBLIC_API_BASE_URL` | Để trống (API same-origin trên Vercel) hoặc URL `https://...` nếu tách API domain |

### 3. Deploy
**Cách A — Import từ Git (khuyến nghị):** đẩy repo lên GitHub/GitLab → tạo project mới trên Vercel → chọn repo → giữ Framework Preset **Next.js**, Root Directory là thư mục gốc → thêm Environment Variables ở trên → Deploy. Chọn Node.js Version **22.x** trong Project Settings.

**Cách B — Vercel CLI:**
```bash
# Đăng nhập và liên kết repo với project Vercel (tạo thư mục .vercel đã được gitignore)
vercel login
vercel link

# Thêm biến môi trường (nhập giá trị khi được hỏi)
vercel env add MONGODB_URI
vercel env add GOOGLE_AI_STUDIO_API_KEY
vercel env add GOOGLE_AI_MODEL

# Deploy preview / production
vercel
vercel --prod
```

Lưu ý: không commit `.env` hoặc `.vercel`; mọi secret chỉ cấu hình trên Vercel Dashboard/CLI.

## Hướng dẫn cài đặt
Để chạy dự án ở môi trường local, hãy thực hiện theo các bước sau:

1. **Clone repository**
   ```bash
   git clone https://github.com/maithehao/my-wallet.git
   cd my-wallet
   ```

2. **Cài đặt dependencies**
   Yêu cầu **Node.js >=22** và sử dụng `pnpm` (khuyến nghị):
   ```bash
   pnpm install
   ```

3. **Cấu hình biến môi trường**
   Sao chép file `.env.example` thành `.env` và điền đủ thông tin:
   ```bash
   cp .env.example .env
   ```

4. **Chạy ứng dụng**
   ```bash
   pnpm dev
   ```
   Ứng dụng sẽ chạy tại: [http://localhost:3000](http://localhost:3000)

## Kiểm thử & kiểm tra chất lượng
Các lệnh kiểm tra (chạy offline, không cần API key thật hay kết nối MongoDB thật):

```bash
# Toàn bộ test suite Vitest (mock Decisions API; Vitest tự cấp dummy MONGODB_URI và key rỗng)
env -u GOOGLE_AI_STUDIO_API_KEY pnpm test

# Strict typecheck cho ứng dụng
pnpm exec tsc --noEmit

# Strict typecheck cho tests và vitest.config.ts
pnpm exec tsc -p tsconfig.test.json --noEmit

# Production build (cần dummy MONGODB_URI vì database.ts yêu cầu biến này lúc build)
MONGODB_URI=mongodb://127.0.0.1:27017/test pnpm build

# Playwright E2E (tự chạy pnpm build, khởi động standalone server trên cổng 3100 với mock API stateful; không cần MongoDB/Gemini key)
pnpm test:e2e

# Chạy Playwright ở chế độ UI / có giao diện trình duyệt
pnpm test:e2e:ui
pnpm test:e2e:headed

# Kiểm tra đối chiếu 1-1 giữa Gherkin @UC-xx và Playwright @UC-xx
pnpm test:e2e:trace
```

> Lần đầu chạy Playwright cần cài trình duyệt: `pnpm exec playwright install chromium`.

## Gherkin User Cases & Playwright E2E
- **Gherkin thuần làm đặc tả**: `e2e/features/*.feature` viết bằng tiếng Việt theo cấu trúc `Feature / Scenario / Given / When / Then`, mỗi user case có tag `@UC-01` … `@UC-21`. Các file này là tài liệu đặc tả, không cần Cucumber/BDD runner.
- **Playwright đối chiếu 1-1**: mỗi tag `@UC-xx` trong `.feature` tương ứng đúng một test có cùng tag trong `e2e/specs/*.spec.ts`. Script `pnpm test:e2e:trace` sẽ fail nếu thiếu test hoặc có test mồ côi.
- **Mock API stateful**: `e2e/fixtures/mock-api.ts` giả lập đầy đủ `GET/POST/PUT/DELETE /api/v1/transactions`, `/balances`, `/categories` và `POST /api/v1/chat` trên bộ dữ liệu in-memory, nhờ đó E2E chạy 100% deterministic, không cần MongoDB thật hay Gemini API.
- **Luôn test bản build mới nhất**: `playwright.config.ts` tự chạy `pnpm build` rồi khởi động `.next/standalone/server.js` trên cổng 3100 (copy `.next/static` vào standalone), nên không cần build thủ công trước `pnpm test:e2e` và không gặp cảnh báo `next start` với `output: "standalone"`.
- **Cách viết user case mới**: thêm `Scenario` với tag mới trong `e2e/features/`, thêm test cùng tag trong `e2e/specs/`, rồi chạy `pnpm test:e2e:trace` và `pnpm test:e2e`.
- **Hai project trình duyệt**: `desktop-chromium` (1280×800) chạy toàn bộ spec trừ tag `@mobile`; `mobile-chromium` (390×844) chạy các scenario gắn tag `@mobile` (hiện tại `@UC-19`).

## Biến môi trường
Cần cấu hình các biến sau trong file `.env`:

- `GOOGLE_AI_STUDIO_API_KEY`: API Key lấy từ [Google AI Studio](https://ai.google.dev/). Chỉ dùng phía server (không đặt tiền tố `NEXT_PUBLIC_`).
- `GOOGLE_AI_MODEL`: Model Decision dùng cho phân tích, mặc định và khuyến nghị `gemini-decision-2` (phải khớp `gemini-decision-<số>`). **Lưu ý chuyển đổi**: nếu file `.env` cũ đang trỏ tới model văn bản cũ, hãy đổi sang `gemini-decision-2` — Decisions API chỉ chấp nhận model Decision; cấu hình sai sẽ trả lỗi an toàn mà không gọi API.
- `MONGODB_URI`: Đường dẫn kết nối tới MongoDB.
- `NEXT_PUBLIC_API_BASE_URL`: URL cơ sở của API (mặc định cho local là http://localhost:3000).

## Triết lý thiết kế UI UX
Dự án theo đuổi phong cách **Modern Fintech Bento Grid**:
- **Light/Dark Mode**: Chuyển chế độ tức thì, lưu lựa chọn trong trình duyệt và nạp theme trước hydration để không nháy sáng/tối.
- **Bento Cards & Glassmorphism**: Thẻ bo góc mềm, border tinh tế, header kính mờ và nền gradient nhẹ.
- **Typography hiện đại**: Plus Jakarta Sans cho văn bản, JetBrains Mono với `tabular-nums` cho mọi con số tiền tệ.
- **Privacy Mode**: Ẩn toàn bộ số tiền bằng `•••••• đ` nhưng vẫn giữ tỷ lệ tiết kiệm %.
- **Micro-interactions & Accessibility**: Toast/ConfirmDialog có `role`, `aria-*`, hỗ trợ phím `Esc`; phím tắt `/` và `n`; thao tác Sửa/Xóa truy cập được bằng bàn phím.
- **Mobile Responsive**: Danh sách giao dịch chuyển thành Card trên mobile với đầy đủ nút Sửa/Xóa.

---
Built by **C4F**
