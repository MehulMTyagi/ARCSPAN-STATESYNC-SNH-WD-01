import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const assets = ["index.html", "style.css", "manufacturer-catalog.js", "webmorph.js", "app.js", "workspace.js", "shopping-chat.js", "img"];
const output = path.join(root, "public");
await mkdir(output, { recursive:true });
for (const asset of assets) await cp(path.join(root, asset), path.join(output, asset), { recursive:true });
console.log("Built public storefront with " + assets.length + " asset entries. Vercel builds api/chat.mjs separately.");
