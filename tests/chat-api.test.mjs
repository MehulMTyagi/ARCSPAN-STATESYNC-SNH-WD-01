import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../api/chat.mjs";

const url = "https://switchyard.example/api/chat";
const send = (raw, headers = {}) => POST(new Request(url, { method:"POST", body:raw,
  headers:{ origin:new URL(url).origin, "content-type":"application/json", ...headers } }));

test("chat API rejects malformed requests before calling the model", async () => {
  for (const body of ["{", JSON.stringify({message:"Travel laptop", history:[], context:{category:"other"}}),
    JSON.stringify({message:"", history:[], context:{category:null, selected:null, mode:null}})]) {
    const result = await send(body);
    assert.equal(result.status, 400);
    assert.equal(result.headers.get("cache-control"), "no-store");
  }
  assert.equal((await send("{}", { origin:"https://other.example" })).status, 403);
  assert.equal((await send(JSON.stringify({message:"a".repeat(12_001)}))).status, 413);
});
