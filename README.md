# DigiDokaan MCP Server

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server that connects AI assistants like **Claude** to the **DigiDokaan** courier platform (Pakistan), so you can book, track and cancel COD shipments across multiple couriers (Leopard, Trax, M&P, BlueEx, TCS and more) just by chatting.

> Unofficial community project. Not affiliated with or endorsed by DigiDokaan / DigiKhata.

## Features / Tools

| Tool | Description |
|---|---|
| `get_gateways` | List courier companies on your account (with gateway ids) |
| `get_cities` | Destination cities for a courier, with optional name search |
| `get_pickup_addresses` | Your pickup addresses (`shipper_id` = `pickup_id`) |
| `book_order` | Book a COD shipment |
| `track_order` | Tracking history |
| `cancel_order` | Cancel a shipment |
| `get_shipper_advice` | Attempted / under-review orders |
| `shipper_advice_action` | Re-attempt or return, with remarks |
| `print_labels` | Airway bill / label link |
| `download_load_sheet` | Load sheet PDF link |

Login and token refresh are handled automatically.

## Requirements
- Node.js 18+
- A DigiDokaan account with API access

## Setup (local)
```bash
git clone https://github.com/<you>/digidokaan-mcp.git
cd digidokaan-mcp
npm install
cp .env.example .env    # fill in your values
node --env-file=.env src/server.js
# MCP endpoint: http://localhost:3000/mcp/<MCP_SECRET>
```

## Configuration (`.env`)
| Variable | Description |
|---|---|
| `DD_BASE_URL` | `https://digidokaan.pk/api/v1/digidokaan` |
| `DD_PHONE` | Your DigiDokaan account number, `92xxxxxxxxxx` |
| `DD_PASSWORD` | Your DigiDokaan password |
| `DD_GATEWAY_ID` | Default courier (run `get_gateways` to see ids, e.g. 3 = Leopard) |
| `DD_PICKUP_ID` | Default `shipper_id` from `get_pickup_addresses` (differs per courier) |
| `DD_STORE_URL`, `DD_BUSINESS_NAME`, `DD_ORIGIN` | Your store slug, business name, origin city |
| `DD_SHIPPER_NAME`, `DD_SHIPPER_PHONE`, `DD_SHIPPER_ADDRESS` | Shipper details printed on the parcel |
| `MCP_SECRET` | Long random string; the endpoint becomes `/mcp/<MCP_SECRET>` |

## Deploy to Vercel (free)
1. Fork / push this repo to your GitHub.
2. Vercel -> **Add New -> Project** -> import the repo (preset: Express or Other).
3. Add all `.env` variables under **Environment Variables** (you can paste the whole `.env`).
4. Deploy. Your connector URL: `https://<project>.vercel.app/mcp/<MCP_SECRET>`

## Connect to Claude
Claude -> **Settings -> Connectors -> Add custom connector** -> paste your connector URL.
Then ask things like: *"DigiDokaan pe Leopard se order book karo"*, *"track BW123..."*.

## Security
- Never commit `.env`. Keep `MCP_SECRET` private: anyone with the full URL can act on your account.
- `book_order`, `cancel_order` and `shipper_advice_action` act on your **live** account.

## License
MIT (c) Yousaf Iqbal
