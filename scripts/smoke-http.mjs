// Checks that a running MCP HTTP server lists the DNS record tools with
// draft 2020-12 bounds. Usage: node scripts/smoke-http.mjs <url>
const url = process.argv[2];
let session;

async function rpc(body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(session && { "mcp-session-id": session }),
    },
    body: JSON.stringify({ jsonrpc: "2.0", ...body }),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  session ??= response.headers.get("mcp-session-id");
  const data = (await response.text()).split("\n").find((line) => line.startsWith("data: "));
  return data && JSON.parse(data.slice(6));
}

await rpc({
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-03-26",
    capabilities: {},
    clientInfo: { name: "smoke", version: "1" },
  },
});
await rpc({ method: "notifications/initialized" });
const { tools } = (await rpc({ id: 2, method: "tools/list" })).result;
console.log(`${tools.length} tools`);

for (const name of ["dnsProvider-createRecord", "dnsProvider-updateRecord"]) {
  const ttl = tools.find((tool) => tool.name === name)?.inputSchema.properties.ttl;
  console.log(name, JSON.stringify(ttl));
  if (ttl?.exclusiveMinimum !== 0) throw new Error(`${name}: exclusiveMinimum is not numeric`);
}
process.exit(0);
