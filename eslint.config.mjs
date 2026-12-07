import js from "@eslint/js";
import globals from "globals";
export default [
  {ignores:["public/**","out/**",".next/**",".vercel/**","test-results/**","playwright-report/**"]},
  js.configs.recommended,
  {files:["*.mjs"],languageOptions:{globals:{...globals.browser,...globals.node,STATE_SYNC_CONFIG:"readonly",STATE_SYNC_GUEST_TEST:"readonly"}}},
  {files:["scripts/*.mjs","tests/*.mjs"],languageOptions:{globals:{...globals.node,...globals.browser}}},
  {files:["sw.js"],languageOptions:{globals:globals.serviceworker}},
  {files:["manufacturer-catalog.js"],languageOptions:{globals:{module:"readonly"}}},
  {rules:{"no-empty":["error",{allowEmptyCatch:true}]}}
];
