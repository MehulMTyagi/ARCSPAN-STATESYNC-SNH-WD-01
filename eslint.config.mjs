import js from "@eslint/js";
import globals from "globals";
const browserBindings = "WebMorph products manufacturerCatalog originalProducts $ view visible index color size preferences previous budgetForm layoutPlan lockedLayout selectedProducts componentMeta specs snapshot applySnapshot planForView panelPositions animatePanels noteProductInspection updateComparisonNotice comparisonPanels inferShoppingPath renderWorkspace layoutManagementControls variantMemory emptyCart department detect detailTerms productFactRows categoryNames categoryKeys allProducts money button laptopReason esc productColorLabel laptopModes narrowComparison laptopLayout isPortableView travelSort savePreviousView savePreferences rebuild shopStatus renderHome quickCheckout workloadList travelList productComparison detailsButton updateComparisonDetails matchingProducts quickCheckout setReadable planShoppingGoal restoreShoppingLayout applyShoppingGoal moveTo showCheckout activeSchema recordComposition budgetDrafts laptopWeight batteryCapacity updateSchemaFacts".split(" ");
export default [
  { ignores:["public/**", ".vercel/**", "test-results/**", "playwright-report/**"] },
  js.configs.recommended,
  { files:["*.js"], languageOptions:{sourceType:"script", globals:{ ...globals.browser, module:"readonly", ...Object.fromEntries(browserBindings.map(name => [name,"writable"])) }},
    rules:{ "no-redeclare":["error",{builtinGlobals:false}], "no-unused-vars":["error",{ vars:"local", args:"after-used" }], "no-empty":["error",{allowEmptyCatch:true}] } },
  { files:["**/*.mjs"], languageOptions:{globals:{...globals.node,...globals.browser}} }
];
