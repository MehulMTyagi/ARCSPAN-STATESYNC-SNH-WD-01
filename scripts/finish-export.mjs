import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const html = await readFile("out/index.html", "utf8");
const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:css|js))"/g)].map(match => match[1]))];
const worker = await readFile("out/sw.js", "utf8");
const revision = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0,8);
await writeFile("out/sw.js",worker
  .replace("/* NEXT_EXPORT_ASSETS */ []",JSON.stringify(assets))
  .replace(/(switchyard-state-[0-9a-f]+)(?=")/,match=>match+"-"+revision));
