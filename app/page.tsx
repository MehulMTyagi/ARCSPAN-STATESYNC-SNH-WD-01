import { readFile } from "node:fs/promises";
import path from "node:path";

function StorefrontShell({ html }: { html: string }) {
  // The StateSync client owns the DOM inside this boundary, including when the Next runtime is offline.
  return <div id="switchyard-shell" className="relative isolate min-h-dvh antialiased" suppressHydrationWarning
    dangerouslySetInnerHTML={{ __html: html }} />;
}

export default async function Page() {
  const shell = await readFile(path.join(process.cwd(), "public", "index.html"), "utf8");
  const revision = shell.match(/\/storefront\.js\?v=([0-9a-f]+)"/)?.[1];
  if (!revision) throw new Error("Build the Switchyard browser shell before running Next.js.");
  const body = shell.slice(shell.indexOf("<body>") + 6, shell.lastIndexOf('<script type="module"'));
  return <>
    <link href="https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&display=swap" rel="stylesheet" />
    <link href={`/style.css?v=${revision}`} rel="stylesheet" />
    <StorefrontShell html={body} />
    <script type="module" src={`/storefront.js?v=${revision}`} />
  </>;
}
