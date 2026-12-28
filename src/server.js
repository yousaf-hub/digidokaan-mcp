import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import { call, sellerPhone, normalizeBuyerPhone } from "./digidokaan.js";

// ---- Defaults for your store (set these in .env / hosting dashboard) ----
const D = {
  gateway_id: process.env.DD_GATEWAY_ID || "3", // 3 Leopards, 5 Trax, 9 Swift, 13 BlueEx, 15 M&P
  pickup_id: process.env.DD_PICKUP_ID || "", // shipper_id from get_pickup_addresses
  store_url: process.env.DD_STORE_URL || "lookerpk",
  business_name: process.env.DD_BUSINESS_NAME || "Looker",
  origin: process.env.DD_ORIGIN || "Bahawalpur",
  shipper_name: process.env.DD_SHIPPER_NAME || "Looker",
  shipper_phone: process.env.DD_SHIPPER_PHONE || "",
  shipper_address: process.env.DD_SHIPPER_ADDRESS || "Court Nora Road, Nederi Market, Bahawalpur",
  source: process.env.DD_SOURCE || "core_api",
};
const SECRET = process.env.MCP_SECRET; // protects the endpoint: /mcp/<MCP_SECRET>

const text = (obj) => ({ content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] });
const gw = z.string().optional().describe(`Courier gateway id (default ${D.gateway_id}). 3 Leopard, 5 Trax, 13 BlueEx, 15 M&P, 17 TCS, 19 Daak, 23 Daewoo, 25 DoDeliver, 27 AHL, 29 Tranzo, 31 Dastaq, 33 Dex.`);

function buildServer() {
  const server = new McpServer({ name: "digidokaan", version: "1.0.0" });

  server.registerTool(
    "get_gateways",
    { description: "List courier gateways (courier companies) available on the DigiDokaan account, with their gateway_id." },
    async () => text(await call("gateways_id", { method: "GET" }))
  );

  server.registerTool(
    "get_cities",
    {
      description: "List destination cities for a courier gateway. Use the returned city 'id' as buyer_city when booking. Pass a search term to filter by name.",
      inputSchema: { gateway_id: gw, search: z.string().optional().describe("Part of a city name to filter, e.g. 'multan'") },
    },
    async ({ gateway_id, search }) => {
      const r = await call("dokaan_cities", { body: { gateway_id: gateway_id || D.gateway_id, courier_bulk: 1 } });
      if (search && Array.isArray(r.data)) {
        const s = search.toLowerCase();
        r.data = r.data
          .filter((c) => String(c.city_name || "").toLowerCase().includes(s))
          .map(({ id, city_name, courier }) => ({ id, city_name, courier }));
      } else if (Array.isArray(r.data)) {
        r.data = r.data.map(({ id, city_name }) => ({ id, city_name }));
      }
      return text(r);
    }
  );

  server.registerTool(
    "get_pickup_addresses",
    { description: "List the account's pickup (shipper) addresses for a gateway. Use shipper_id as pickup_id when booking.", inputSchema: { gateway_id: gw } },
    async ({ gateway_id }) => text(await call("get-pickUp-address", { body: { source: D.source, gateway_id: gateway_id || D.gateway_id } }))
  );

  server.registerTool(
    "book_order",
    {
      description:
        "Book a real COD shipment on DigiDokaan. This creates a live order - confirm all details with the user first. buyer_city must be a city id from get_cities for the same gateway.",
      inputSchema: {
        buyer_name: z.string(),
        buyer_number: z.string().describe("Customer phone, 03xxxxxxxxx or +92xxxxxxxxxx"),
        buyer_address: z.string(),
        buyer_city: z.union([z.string(), z.number()]).describe("City id from get_cities"),
        amount: z.number().describe("COD amount to collect (0 for prepaid/replacement)"),
        product_name: z.string().describe("e.g. 's-34 pink bunny kitty set'"),
        quantity: z.number().int().default(1),
        piece: z.number().int().default(1).describe("Number of labels/packets, usually 1"),
        weight: z.number().default(0.5).describe("kg"),
        parcel_value: z.number().optional().describe("Required when amount is 0"),
        special_instruction: z.string().default("Allow to open. Call the customer 2 to 3 times before delivery."),
        external_reference_no: z.string().optional().describe("Your own ref number, e.g. 2801"),
        shipment_type: z.enum(["1", "2", "3"]).default("1").describe("1 overnight, 2 detain, 3 overland"),
        gateway_id: gw,
        pickup_id: z.string().optional().describe("shipper_id from get_pickup_addresses (defaults to DD_PICKUP_ID)"),
      },
    },
    async (a) => {
      const pickup = a.pickup_id || D.pickup_id;
      if (!pickup) return text({ error: "pickup_id missing. Call get_pickup_addresses and set DD_PICKUP_ID." });
      if (!a.amount && !a.parcel_value) return text({ error: "parcel_value is required when amount is 0" });
      const body = {
        seller_number: sellerPhone(),
        buyer_number: normalizeBuyerPhone(a.buyer_number),
        buyer_name: a.buyer_name,
        buyer_address: a.buyer_address,
        buyer_city: String(a.buyer_city),
        piece: a.piece,
        quantity: a.quantity,
        amount: a.amount,
        parcel_value: a.parcel_value ?? a.amount,
        special_instruction: a.special_instruction,
        product_name: a.product_name,
        store_url: D.store_url,
        business_name: D.business_name,
        origin: D.origin,
        gateway_id: a.gateway_id || D.gateway_id,
        shipper_address: D.shipper_address,
        shipper_name: D.shipper_name,
        shipper_phone: D.shipper_phone,
        shipment_type: a.shipment_type,
        external_reference_no: a.external_reference_no || "",
        weight: a.weight,
        other_product: true,
        pickup_id: pickup,
        source: D.source,
        new_destination_city_check: "new_destination_city_check",
      };
      return text(await call("order-book", { body }));
    }
  );

  server.registerTool(
    "track_order",
    { description: "Get tracking history/status of a DigiDokaan shipment.", inputSchema: { tracking_no: z.string() } },
    async ({ tracking_no }) => text(await call("get-order-tracking", { body: { tracking_no } }))
  );

  server.registerTool(
    "cancel_order",
    {
      description: "Cancel a booked DigiDokaan shipment. Confirm with the user first.",
      inputSchema: { tracking_no: z.string(), gateway_id: gw },
    },
    async ({ tracking_no, gateway_id }) =>
      text(await call("order-cancel", { body: { phone: sellerPhone(), tracking_no, source: D.source, gateway_id: gateway_id || D.gateway_id } }))
  );

  server.registerTool(
    "get_shipper_advice",
    { description: "List orders waiting for shipper advice (attempted / under review) on a gateway.", inputSchema: { gateway_id: gw } },
    async ({ gateway_id }) => text(await call("get_shipper_advice_order", { body: { source: D.source, gateway_id: gateway_id || D.gateway_id } }))
  );

  server.registerTool(
    "shipper_advice_action",
    {
      description: "Send re-attempt or return advice for an attempted shipment. Confirm with the user first.",
      inputSchema: {
        tracking_no: z.string(),
        action: z.enum(["reattempt", "return"]),
        remarks: z.string().max(254).describe("e.g. corrected full address + 'call customer on arrival'"),
        gateway_id: gw,
      },
    },
    async ({ tracking_no, action, remarks, gateway_id }) =>
      text(
        await call("shipper_advice_action", {
          body: {
            phone: sellerPhone(),
            gateway_id: gateway_id || D.gateway_id,
            tracking_no,
            shipper_advice_status: action,
            shipper_advice_remarks: remarks,
            source: D.source,
          },
        })
      )
  );

  server.registerTool(
    "print_labels",
    { description: "Get airway bill / label link for one or more tracking numbers.", inputSchema: { tracking_numbers: z.array(z.string()).min(1), gateway_id: gw } },
    async ({ tracking_numbers, gateway_id }) =>
      text(await call("print-label", { body: { tracking_numbers, phone: sellerPhone(), gateway_id: gateway_id || D.gateway_id } }))
  );

  server.registerTool(
    "download_load_sheet",
    {
      description: "Generate a load sheet PDF link for booked orders.",
      inputSchema: { tracking_numbers: z.array(z.string()).min(1), orders: z.array(z.string()).optional().describe("DigiDokaan order_no values"), gateway_id: gw },
    },
    async ({ tracking_numbers, orders, gateway_id }) =>
      text(await call("download-load-sheet", { body: { orders: orders || [], tracking_numbers, phone: sellerPhone(), gateway_id: gateway_id || D.gateway_id } }))
  );

  return server;
}

// ---- HTTP (Streamable HTTP, stateless) ----
const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => res.send("DigiDokaan MCP server is running."));

const path = SECRET ? `/mcp/${SECRET}` : "/mcp";
app.post(path, async (req, res) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => {
    transport.close();
    server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
  }
});
app.all(path, (_req, res) => res.status(405).json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null }));

const PORT = process.env.PORT || 3000;
if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`DigiDokaan MCP listening on :${PORT}${path}`));
}
export default app;