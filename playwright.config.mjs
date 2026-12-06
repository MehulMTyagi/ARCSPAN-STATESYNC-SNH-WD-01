import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
export default defineConfig({
  testDir:"./tests", testMatch:"**/*.spec.mjs", workers:1, retries:0, reporter:"list",
  use:{viewport:{width:1440,height:900}, contextOptions:{reducedMotion:"reduce"},
    launchOptions:{executablePath:process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined)}},
  projects:[
    {name:"account",testMatch:"**/statesync-cloud.spec.mjs",use:{baseURL:"http://127.0.0.1:4189"}},
    {name:"local",testMatch:"**/statesync.spec.mjs",use:{baseURL:"http://127.0.0.1:4190"}}
  ],
  webServer:[
    {command:"node tests/server.mjs",url:"http://127.0.0.1:4189",reuseExistingServer:false},
    {command:"node tests/server.mjs --local-guest",url:"http://127.0.0.1:4190",reuseExistingServer:false}
  ]
});
