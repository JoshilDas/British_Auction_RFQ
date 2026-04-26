# RFQ British Auction System

Built with **Django REST Framework** + **React** + **Django Channels (WebSocket)**  
Database: `SQLite` | Timezone: `IST (Asia/Kolkata)`

---

## What Is This?

An RFQ (Request for Quotation) system where a Buyer creates an auction and Suppliers compete by submitting progressively lower bids in real-time — **British Auction style**.

---

## Architecture (HLD)

![High Level Design](HLD.png)

A 3-tier architecture: a **React SPA** frontend, a **Django ASGI** application server (served via Daphne + Channels), and a **SQLite3** database. **Redis** acts as the channel layer for real-time WebSocket broadcasting across all connected clients.

### Component breakdown

**React frontend** — Single-page application serving both buyers and suppliers. Buyers manage auctions via REST. Both roles maintain a persistent WebSocket connection to receive live auction state without page refreshes.

**Daphne ASGI server** — Replaces Django's default WSGI server. Handles HTTP and WebSocket protocols concurrently in the same process, making real-time bidding possible alongside standard REST traffic.

**REST API** — Django views and DRF serializers. Handles auction CRUD, bid submission, and authentication. Intentionally thin — all business logic is delegated to `services.py`.

**WS consumer (`AuctionConsumer`)** — Django Channels consumer. On connect, joins the auction's channel group and emits an `INIT` event with current auction state. Read-only from the client's perspective — browsers receive updates but cannot push messages over WebSocket.

**Bid service (`services.py`)** — Core business logic. Runs inside a database transaction with `select_for_update()` to prevent race conditions. Validates the bid, saves it, re-ranks all bids, evaluates the auto-extension trigger, extends `bid_close_time` if conditions are met (capped at `forced_close_time`), then calls `channel_layer.group_send()` to broadcast the result.

**Redis (channel layer)** — Receives `group_send` from the bid service and fans the `BID_UPDATE` event out to every `AuctionConsumer` subscribed to that auction's channel group — across all connected browsers simultaneously.

**SQLite3** — Stores `Auction`, `Bid`, `UserProfile`, and `AuctionActivityLog`. `bid_close_time` is mutable and can be extended during an active auction. `forced_close_time` is immutable and acts as the hard ceiling.

---

## User Roles & Flow

**Superuser (Django Admin)**
- Creates initial buyer/supplier accounts via `POST /api/auth/register/`

**Buyer**
- Login → `/buyer/dashboard`
- Create RFQ (auction)
- Activate auction → `POST /api/auctions/<id>/activate/`

**Supplier**
- Login → `/supplier/dashboard`
- See all `ACTIVE` auctions (Dream11-style cards)
- Click auction → enter live bidding room
- Place bids via `HTTP POST` (not WebSocket)

---

## Database Schema

![Database Schema](db-schema.png)

Six tables make up the data model. `users` is Django's built-in auth table. `user_profiles` extends it with a role. `auctions` is the central entity — all bids, logs, and supplier invites hang off it. `bids` tracks every submission with full charge breakdown and a live rank. `auction_activity_logs` provides a full audit trail. `auction_suppliers` records which suppliers are invited to each auction.

### `UserProfile`
| Field | Details |
|-------|---------|
| `user` | OneToOne → Django User |
| `role` | `BUYER` \| `SUPPLIER` |

### `Auction`
| Field | Details |
|-------|---------|
| `rfq_name`, `reference_id` | Auction identity |
| `created_by` | FK → User (Buyer) |
| `bid_start_time` | When bidding opens |
| `bid_close_time` | Mutable — can be extended |
| `forced_close_time` | Immutable — hard stop, never changes |
| `pickup_service_date` | Service date for the RFQ |
| `trigger_window_minutes` | Extension window X |
| `extension_duration_minutes` | Extension amount Y |
| `extension_trigger_type` | `BID_RECEIVED` \| `ANY_RANK_CHANGE` \| `L1_RANK_CHANGE` |
| `current_lowest_bid` | Denormalized for performance |
| `current_l1_supplier` | FK → User |
| `status` | `PENDING` \| `ACTIVE` \| `CLOSED` \| `FORCE_CLOSED` |

### `Bid`
| Field | Details |
|-------|---------|
| `auction`, `supplier` | FKs |
| `carrier_name` | Carrier details |
| `freight_charges`, `origin_charges`, `destination_charges` | Cost breakdown |
| `total_amount` | Auto-calculated (sum of 3 charges) |
| `transit_time`, `quote_validity` | Terms |
| `rank` | Recalculated after every bid |

### `AuctionActivityLog`
| Field | Details |
|-------|---------|
| `auction` | FK |
| `event_type` | `BID_SUBMITTED` \| `TIME_EXTENDED` \| `AUCTION_CLOSED` \| `FORCE_CLOSED` |
| `description` | Reason for every event |
| `triggered_by` | FK → User (nullable) |
| `created_at` | Timestamp |

---

## API Endpoints

### Auth
| Method | Endpoint | Access |
|--------|----------|--------|
| `POST` | `/api/auth/register/` | Superuser / Buyer only |
| `POST` | `/api/auth/login/` | All — returns token + role |

### Auctions
| Method | Endpoint | Access |
|--------|----------|--------|
| `GET` | `/api/auctions/` | Buyer: own auctions \| Supplier: all active |
| `POST` | `/api/auctions/` | Buyer only |
| `GET` | `/api/auctions/<id>/` | Detail — bids, rankings, logs |
| `POST` | `/api/auctions/<id>/activate/` | Buyer (owner) only |
| `POST` | `/api/auctions/<id>/bids/` | Supplier only |

### WebSocket
| | Endpoint | Notes |
|-|----------|-------|
| `WS` | `ws/auction/<id>/` | Live updates — read only |

---

## Bid Validation Rules

All run inside `select_for_update()` on the Auction row, in order:

1. Auction status must be `ACTIVE`
2. `now > forced_close_time` → mark `FORCE_CLOSED`, reject bid
3. `now > bid_close_time` → reject (auction expired)
4. `now < bid_start_time` → reject (auction not started)
5. Auction owner cannot bid
6. New total must be strictly lower than `current_lowest_bid`
7. Supplier already L1 cannot bid unless lowering their own price

---

## Extension Logic

Runs inside the same atomic block after every valid bid:

```
Is now within last X minutes of bid_close_time?
    YES →
        BID_RECEIVED    → always extend
        ANY_RANK_CHANGE → extend if any rank changed
        L1_RANK_CHANGE  → extend only if L1 supplier changed

New bid_close_time = min(bid_close_time + Y minutes, forced_close_time)
```

- If extension would exceed `forced_close_time` → skip and log reason
- Every extension is logged in `AuctionActivityLog` with reason

---

## WebSocket Behavior

**On connect**, server sends:
```json
{
  "type": "connected",
  "bid_close_time": "...",
  "forced_close_time": "...",
  "current_lowest_bid": "...",
  "status": "ACTIVE",
  "server_time": "..."
}
```
Client uses `server_time` to calculate clock drift and sync the countdown timer.

**On every valid bid**, server broadcasts:
```json
{
  "type": "new_bid",
  "bid": { "..." : "..." },
  "current_lowest_bid": "...",
  "bid_close_time": "..."
}
```

> WS is strictly read-only for clients. Bids are always submitted via HTTP POST.

---

## Key Design Decisions

| Decision | Why |
|----------|-----|
| Bids via HTTP, not WS | Needs atomic transaction + validation |
| `select_for_update()` on Auction row | Prevents race condition on concurrent bids |
| `forced_close_time` never mutates | Hard business rule — absolute deadline |
| `current_lowest_bid` denormalized | Avoids expensive aggregation on every bid |
| Server sends `server_time` on WS connect | Client corrects clock drift for timer sync |
| WS broadcast only | All logic stays in HTTP layer |
| All logic in `services.py` | Views stay thin; logic is testable |

---

## Edge Cases Covered

- `forced_close_time` must be `>` `bid_close_time` at creation
- Extension never exceeds `forced_close_time`
- Race condition on concurrent bids — `select_for_update()`
- Auction owner cannot bid
- Supplier already L1 cannot place an equal or higher bid
- All 3 extension trigger types handled
- Auction not yet started
- Timer server-synced with client drift correction
- WS failure never breaks bid submission
- Activity log for every event with reason
- L1/L2/L3 rankings recalculated after every bid
- All datetimes stored and displayed in IST

---

## Timezone

All datetimes are in **IST (Asia/Kolkata)**.

```python
# settings.py
TIME_ZONE = 'Asia/Kolkata'
USE_TZ = True
```

```javascript
// Frontend
date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
```

---

## Setup

### Backend
```bash
pip install django djangorestframework channels daphne

python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
daphne config.asgi:application
```

### Frontend
```bash
npm install
npm run dev
```

---

## Production Note

Supplier accounts are currently created by a superuser via `POST /api/auth/register/`. In production, this would be replaced with an email-based onboarding flow — magic link invitation with a forced password reset on first login.
