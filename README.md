# DigiDokaan MCP Server (for Claude custom connector)

Connects Claude to the DigiDokaan courier API so Claude can book, track and cancel
shipments, list cities/pickup addresses and send shipper advice (re-attempt / return).

## Tools
| Tool | What it does |
|---|---|
| get_gateways | Couriers on your account (gateway ids) |
| get_cities | Destination cities for a courier (use `id` as buyer_city), optional search |
| get_pickup_addresses | Your pickup addresses (use `shipper_id` as pickup_id) |
| book_order | Book a COD shipment |
| track_order | Tracking history |
| cancel_order | Cancel a shipment |
| get_shipper_advice | Attempted / under-review orders |
| shipper_advice_action | Re-attempt or return with remarks |
| print_labels | Airway bill / label link |
| download_load_sheet | Load sheet PDF link |

Login token is handled automatically (login -> cache -> refresh / re-login on 401).

## Run locally
```bash
npm install
cp .env.example .env      # fill in values
node --env-file=.env src/server.js
# -> http://localhost:3000/mcp/<MCP_SECRET>
```

## Deploy (Render.com, free)
1. Push this folder to a **private** GitHub repo (`.env` is git-ignored).
2. Render -> New -> Web Service -> pick the repo.
   Build: `npm install`  Start: `npm start`
3. Add every variable from `.env.example` under **Environment**.
4. Your URL: `https://<your-app>.onrender.com/mcp/<MCP_SECRET>`

(Railway / Fly.io / any Node 18+ host works the same way.)

## Add to Claude
claude.ai -> Settings -> Connectors -> **Add custom connector** -> paste the URL above.

## First-time setup
1. Ask Claude: "DigiDokaan gateways btao" -> pick your courier, set `DD_GATEWAY_ID`.
2. "DigiDokaan pickup addresses btao" -> set `DD_PICKUP_ID` to your `shipper_id`.
3. Test with the **dev** base URL + testing credentials first, then switch
   `DD_BASE_URL`, `DD_PHONE`, `DD_PASSWORD` to live values from DigiDokaan.

Keep `MCP_SECRET` private: anyone with the full URL can book orders on your account.
