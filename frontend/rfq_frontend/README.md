# RFQ Auction — React Frontend

## Setup

```bash
npm install
npm start        # dev server on :3000 (proxies /api and /ws to :8000)
npm run build    # production build
```

## Pages

| Route | Role | Description |
|---|---|---|
| `/login` | All | Login with username + password |
| `/buyer/dashboard` | BUYER | All own auctions, create button |
| `/buyer/create` | BUYER | Create new RFQ form |
| `/supplier/dashboard` | SUPPLIER | Dream11-style live auction cards |
| `/auction/:id` | Both | Full detail — live rankings, bid form, activity log |

## Key Design Decisions

- **Proxy**: `package.json` proxies `/api` and `/ws` to `http://localhost:8000`
- **Timezone**: All datetimes displayed in IST via `toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })`
- **CountdownTimer**: Receives `serverTimeISO` from WebSocket `INIT` event to calculate drift. All ticking is client-side display only — server controls actual close time.
- **WebSocket**: Read-only. Handles `INIT` (on connect) and `BID_UPDATE` (on every bid). Auto-reconnects every 3 seconds.
- **"Extended!" flash**: Amber pulse animation triggered when `bid_close_time` changes via WS.
- **Bid form**: Only shown to SUPPLIERs when auction is ACTIVE. Live total preview shows green/red vs current L1.
- **No axios** — plain `fetch` wrapper in `src/api/client.js`

## IST datetime input
`CreateAuction.js` converts `datetime-local` values (treated as IST) to ISO with `+05:30` offset before sending to backend.
