import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import path from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = path.join(root, "public");
await mkdir(output,{recursive:true});
for(const asset of ["index.html","style.css","img"]) await cp(path.join(root,asset),path.join(output,asset),{recursive:true});
const config = {url:process.env.STATESYNC_SUPABASE_URL || "", key:process.env.STATESYNC_SUPABASE_PUBLISHABLE_KEY || "",
  inspectOwner:process.env.STATESYNC_INSPECTOR_USER_ID || ""};
if(config.key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key)) throw new Error("A Supabase publishable key is required.");
if(config.url && (new URL(config.url).protocol !== "https:" || !new URL(config.url).hostname.endsWith(".supabase.co"))) throw new Error("Invalid Supabase project URL.");
await build({entryPoints:[path.join(root,"app.mjs")],outfile:path.join(output,"storefront.js"),bundle:true,
  minify:true,format:"esm",define:{STATE_SYNC_CONFIG:JSON.stringify(config),STATE_SYNC_GUEST_TEST:"false"}});
const buildId=createHash("sha256");
for(const asset of ["index.html","style.css","storefront.js"]) buildId.update(await readFile(path.join(output,asset)));
const revision=buildId.digest("hex").slice(0,12);
const indexPath=path.join(output,"index.html");
await writeFile(indexPath,(await readFile(indexPath,"utf8")).replaceAll("__BUILD__",revision));
const worker=(await readFile(path.join(root,"sw.js"),"utf8")).replaceAll("__BUILD__",revision);
await writeFile(path.join(output,"sw.js"),worker);
console.log("Built the Switchyard storefront and versioned offline shell.");
