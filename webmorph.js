"use strict";

/**
 * @typedef {{id:string, title:string, department:string, signals:string[], actions:string[], priority:number, placement?:"side", detailsFirst?:boolean, sequence?:boolean, data?:string[], requires?:string[], span?:"full"}} Component
 * @typedef {{id:string, score:number, expanded:boolean, actions:string[]}} Panel
 * @typedef {{objective:string, signals:string[], urgent:boolean, budget:number|null, constraints:Record<string, unknown>, readable:boolean, expertise?:string, categories?:string[], urgency?:string, deadline?:string|null, source?:string}} ShoppingIntent
 * @typedef {{department:string, compact:boolean, feedback:Record<string,number>, history:Record<string,number>, hints:string[], hasProducts:boolean, preferredPanel?:string, width?:number, coarse?:boolean, reducedMotion?:boolean, standard?:boolean, selectedId?:string|null, cartCount?:number}} LayoutContext
 */
const WebMorph = (() => {
  /** @type {Component[]} */
  const registry = [
    { id:"work", title:"Programming picks", department:"laptop", signals:["work"], actions:["development"], priority:54, detailsFirst:true },
    { id:"gaming", title:"Graphics & display", department:"laptop", signals:["gaming"], actions:["graphics"], priority:55, detailsFirst:true },
    { id:"portable", title:"Travel shortlist", department:"laptop", signals:["portable"], actions:["ports","weight","battery"], priority:57, placement:"side" },
    { id:"compare", title:"Compare specs", department:"laptop", signals:["compare"], actions:["product"], priority:75 },
    { id:"bagCompare", title:"Compare bags", department:"bag", signals:["bagCompare"], actions:["product"], priority:90 },
    { id:"headphoneCompare", title:"Compare headphones", department:"headphone", signals:["headphoneCompare"], actions:["product"], priority:90 },
    { id:"monitorCompare", title:"Compare monitors", department:"monitor", signals:["monitorCompare"], actions:["product"], priority:90 },
    { id:"shoeCompare", title:"Compare shoes", department:"shoe", signals:["shoeCompare"], actions:["product"], priority:90 },
    { id:"quick", title:"Quick checkout", department:"laptop", signals:["quick"], actions:["budget","checkout"], priority:80 },
    { id:"budget", title:"Budget matches", department:"*", signals:["budget"], actions:["budget","product"], priority:45, data:["budget"] },
    { id:"shortlist", title:"Recently viewed laptops", department:"laptop", signals:["shortlist"], actions:["compare"], priority:70 },
    { id:"bagTravel", title:"Pack for a trip", department:"bag", signals:["bagTravel"], actions:["choose","dimensions","review"], sequence:true, priority:78, placement:"side" },
    { id:"bagCommute", title:"Check your daily carry", department:"bag", signals:["bagCommute"], actions:["sleeve","organization","review"], sequence:true, priority:78, placement:"side" },
    { id:"shoeTrail", title:"Choose trail shoes", department:"shoe", signals:["shoeTrail"], actions:["terrain","fit","review"], sequence:true, priority:78, placement:"side" },
    { id:"shoeEveryday", title:"Find your everyday fit", department:"shoe", signals:["shoeEveryday"], actions:["fit","style","review"], sequence:true, priority:78 },
    { id:"packing", title:"Packing list", department:"bag", signals:["packing","portable"], actions:["packing"], priority:50, data:["products"] },
    { id:"fit", title:"Fit & sizes", department:"shoe", signals:["fit"], actions:["variants"], priority:50, data:["products"] },
    { id:"bundle", title:"Shop your setup", department:"*", signals:["bundle"], actions:["department"], priority:72, data:["categories"], span:"full" },
    { id:"budgetGuide", title:"Set a spending limit", department:"*", signals:["budgetGuide"], actions:["budget"], priority:64, requires:["guide"] },
    { id:"guide", title:"Choose what to prioritize", department:"*", signals:["guide"], actions:["set-priority"], priority:62, data:["products"] },
    { id:"delivery", title:"Delivery planning", department:"*", signals:["delivery"], actions:["set-deadline"], priority:59, data:["deadline"] },
    { id:"tradeoffs", title:"Compare trade-offs", department:"laptop", signals:["tradeoffs"], actions:["product"], priority:62, data:["products"], span:"full" },
    { id:"recommendations", title:"Recommended products", department:"*", signals:["recommendations"], actions:["product"], priority:49, data:["products"] },
    { id:"specs", title:"Specification breakdown", department:"*", signals:["specs"], actions:["details"], priority:61, data:["products"] }
  ];
  const ids = registry.map(item => item.id);
  const departments = ["laptop", "bag", "shoe", "headphone", "monitor"];
  const numericLimits = {budget:1_000_000, ram:128, ssd:4096, capacity:100, sleeve:20, size:60};
  const textLimits = {brand:40, color:60, use:40, sizeSystem:2};

  /** @param {Record<string, unknown>} raw */
  function normalizeConstraints(raw) {
    const input = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
    return Object.fromEntries([
      ...Object.entries(numericLimits).flatMap(([key, limit]) => {
        const value = input[key];
        const number = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
        return Number.isFinite(number) && number > 0 && number <= limit ? [[key, number]] : [];
      }),
      ...Object.entries(textLimits).flatMap(([key, limit]) => {
        const value = input[key];
        return typeof value === "string" && value.trim() && value.length <= limit &&
          (key !== "sizeSystem" || ["US", "EU"].includes(value)) ? [[key, value.trim()]] : [];
      })
    ]);
  }

  /** @param {Partial<ShoppingIntent>} raw @returns {ShoppingIntent} */
  function normalizeIntent(raw) {
    raw ||= {};
    const categories = Array.isArray(raw.categories) ? departments.filter(category => raw.categories.includes(category)) : [];
    const constraints = normalizeConstraints(raw.constraints);
    const budget = normalizeConstraints({budget:raw.budget ?? constraints.budget}).budget ?? null;
    return {
      objective: ids.includes(raw.objective) ? raw.objective : "browse",
      signals: Array.isArray(raw.signals) ? validateHints(raw.signals) : [],
      categories,
      urgency: raw.urgent === true ? "urgent" : raw.urgency === "flexible" ? "flexible" : "unspecified",
      urgent: raw.urgent === true,
      budget,
      expertise: ["beginner", "expert"].includes(raw.expertise) ? raw.expertise : "unspecified",
      constraints,
      readable: raw.readable === true,
      deadline: ["today","this week","flexible"].includes(raw.deadline) ? raw.deadline : null,
      source: ["local","assistant","behavior","control"].includes(raw.source) ? raw.source : "control"
    };
  }

  /** @param {Component} component @param {string} department */
  const supports = (component, department) => component.department === department ||
    component.department === "*" && departments.includes(department);

  /** @param {Component} component @param {ShoppingIntent} intent @param {LayoutContext} context @param {Panel[]} [panels] */
  function canRender(component, intent, context, panels) {
    const data = { products:context.hasProducts, budget:typeof intent.budget === "number",
      categories:(intent.categories?.length || 0) > 1, deadline:Boolean(intent.deadline) };
    return (component.data || []).every(key => data[key]) &&
      (!panels || (component.requires || []).every(id => panels.some(panel => panel.id === id)));
  }
  /** @param {unknown} raw @returns {string[]} */
  function validateHints(raw) {
    if (!Array.isArray(raw) || raw.length > ids.length || !raw.every(id => typeof id === "string" && ids.includes(id))) return [];
    return [...new Set(raw)];
  }
  /** @param {ShoppingIntent} intent @param {LayoutContext} context @returns {Panel[]} */
  function compose(intent, context) {
    const hints = validateHints(context.hints);
    const candidates = registry.filter(component => {
      if (!supports(component, context.department) || !canRender(component, intent, context)) return false;
      if (component.id === "budgetGuide" && (intent.budget || intent.signals.includes("quick"))) return false;
      if (component.id === "budget" && (!intent.budget || intent.signals.includes("quick"))) return false;
      if (!context.hasProducts && !["quick","budget","compare","bundle","delivery"].includes(component.id)) return false;
      return component.signals.some(signal => intent.signals.includes(signal));
    });
    const panels = candidates.map(component => {
      const vote = Math.max(-1, Math.min(1, Number(context.feedback[component.id]) || 0));
      const visits = Math.min(5, Math.max(0, Number(context.history[component.id]) || 0));
      const score = component.priority + (component.id === intent.objective ? 14 : 0) +
        (intent.urgent && component.id === "quick" ? 32 : 0) + (context.preferredPanel === component.id ? 1000 : 0) + vote * 24 + visits * 2 + (hints.includes(component.id) ? 6 : 0) +
        (intent.expertise === "beginner" && component.id === "guide" || intent.expertise === "expert" && component.id === "specs" ? 18 : 0);
      return { id: component.id, score, expanded:true, actions:component.actions.slice() };
    }).sort((first, second) => second.score - first.score);
    const openCount = context.compact || intent.readable || intent.urgent ? 1 : 3;
    return panels.map((panel, index) => ({ ...panel, expanded:index < openCount }));
  }
  /** @param {unknown} value @param {string} department @returns {value is Panel[]} */
  function validPlan(value, department) {
    if (!Array.isArray(value) || value.length > registry.length) return false;
    const seen = new Set();
    return value.every(panel => {
      if (!panel || typeof panel !== "object" || seen.has(panel.id)) return false;
      const component = registry.find(item => item.id === panel.id && supports(item, department));
      seen.add(panel.id);
      return Boolean(component && Object.keys(panel).every(key => ["id","score","expanded","actions"].includes(key)) &&
        Number.isFinite(panel.score) && typeof panel.expanded === "boolean" && Array.isArray(panel.actions) &&
        panel.actions.length === component.actions.length && component.actions.every((action,i) => action === panel.actions[i]));
    });
  }
  /** @param {ShoppingIntent} intent @param {LayoutContext} context @param {Panel[]} panels */
  function buildSchema(intent, context, panels) {
    const lead = registry.find(entry => entry.id === panels[0]?.id);
    const urgentCheckout = lead?.id === "quick";
    const workspace = panels.length > 0;
    const showcase = context.hasProducts && !urgentCheckout;
    const compact = context.compact || intent.readable || intent.urgent;
    const placement = lead?.placement === "side" && showcase && !intent.readable && (context.width || 0) >= 1100 ? "side" : "stack";
    const columns = placement === "stack" && workspace && !compact && (context.width || 0) >= 1100 &&
      panels.length > 1 && (intent.expertise !== "unspecified" || intent.categories?.length > 1 || panels.some(panel => ["tradeoffs","bundle"].includes(panel.id))) ? 2 : 1;

    return {
      version:1,
      intent,
      context:{ department:context.department, width:context.width || 0, coarse:Boolean(context.coarse),
        reducedMotion:Boolean(context.reducedMotion), selectedId:context.selectedId ?? null, cartCount:context.cartCount || 0,
        history:Object.fromEntries(panels.map(panel => [panel.id, Math.max(0, Math.min(5, Number(context.history[panel.id]) || 0))])) },
      placement,
      columns,
      density:intent.readable ? "readable" : compact ? "compact" : "normal",
      regions:{ workspace, showcase, purchase:showcase, detailsFirst:Boolean(lead?.detailsFirst) },
      panels:panels.map((panel, index) => {
        const meta = registry.find(entry => entry.id === panel.id);
        const span = columns === 2 && (index === 0 || meta.span === "full") ? 2 : 1;
        return { ...panel, span };
      }),
      navigation:panels.map(({ id }) => ({ id, target:"panel-" + id, label:registry.find(entry => entry.id === id).title })),
      controls:[...new Set(panels.flatMap(({ actions }) => actions))],
      sequences:Object.fromEntries(panels.filter(panel => registry.find(entry => entry.id === panel.id).sequence)
        .map(panel => [panel.id, [...panel.actions]]))
    };
  }

  /** @param {ShoppingIntent} intent @param {LayoutContext} context @param {Panel[]} [locked] */
  function composeSchema(intent, context, locked) {
    const known = normalizeIntent(intent);
    const eligible = context.standard ? [] : locked && validPlan(locked, context.department) ? locked : compose(known, context);
    const panels = eligible.filter(panel => canRender(registry.find(entry => entry.id === panel.id), known, context, eligible));
    return buildSchema(known, context, panels);
  }

  /** @param {unknown} schema @param {ShoppingIntent} intent @param {LayoutContext} context @param {Panel[]} [locked] */
  function validSchema(schema, intent, context, locked) {
    if (!schema || typeof schema !== "object") return false;
    try { return JSON.stringify(schema) === JSON.stringify(composeSchema(intent, context, locked)); }
    catch { return false; }
  }

  /** @param {unknown} filters */
  function validAssistantFilters(filters) {
    if (filters == null) return true;
    if (typeof filters !== "object" || Array.isArray(filters)) return false;
    const valid = normalizeConstraints(/** @type {Record<string, unknown>} */ (filters));
    return Object.entries(filters).every(([key, value]) => {
      if (!Object.hasOwn(numericLimits, key) && !Object.hasOwn(textLimits, key)) return false;
      return value === null || valid[key] === value;
    });
  }

  return { registry, validateHints, normalizeConstraints, normalizeIntent, compose, validPlan, composeSchema, validSchema, validAssistantFilters };
})();
if (typeof module === "object" && module.exports) module.exports = WebMorph;
