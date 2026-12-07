import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";

const guest = process.argv.includes("--local-guest");
const testBundle = guest && (await build({
  entryPoints:["app.mjs"], bundle:true, write:false, format:"esm",
  define:{STATE_SYNC_CONFIG:"{}",STATE_SYNC_GUEST_TEST:"true"}
})).outputFiles[0].contents;
const root = path.resolve(guest?"public":"out");
const types = { ".js":"text/javascript", ".html":"text/html; charset=utf-8", ".css":"text/css", ".webp":"image/webp", ".png":"image/png", ".svg":"image/svg+xml" };
http.createServer(async (req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  const target = path.resolve(root,"." + (pathname === "/" ? "/index.html" : pathname));
  if (!target.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
  try {
    const bytes = guest && pathname==="/storefront.js" ? testBundle : await readFile(target);
    res.writeHead(200,{"Content-Type":types[path.extname(target)] || "application/octet-stream"}).end(bytes);
  } catch { res.writeHead(404).end(); }
}).listen(guest?4190:4189,"127.0.0.1");
