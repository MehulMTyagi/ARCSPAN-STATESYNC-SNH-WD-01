import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
const root = path.resolve("public");
const types = { ".js":"text/javascript", ".html":"text/html; charset=utf-8", ".css":"text/css", ".webp":"image/webp", ".png":"image/png" };
http.createServer(async (req,res) => {
  const pathname = new URL(req.url,"http://localhost").pathname;
  const target = path.resolve(root,"." + (pathname === "/" ? "/index.html" : pathname));
  if (!target.startsWith(root + path.sep)) { res.writeHead(404).end(); return; }
  try {
    const bytes = await readFile(target);
    res.writeHead(200,{"Content-Type":types[path.extname(target)] || "application/octet-stream"}).end(bytes);
  } catch { res.writeHead(404).end(); }
}).listen(4189,"127.0.0.1");
