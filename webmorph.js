"use strict";

/**
 * @typedef {{id:string, title:string, department:string, signals:string[], actions:string[], priority:number, placement?:"side", detailsFirst?:boolean}} Component
 * @typedef {{id:string, score:number, expanded:boolean, actions:string[]}} Panel
 * @typedef {{objective:string, signals:string[], urgent:boolean, budget:number|null, constraints:Record<string, unknown>, readable:boolean}} ShoppingIntent
 * @typedef {{department:string, compact:boolean, feedback:Record<string,number>, history:Record<string,number>, hints:string[], hasProducts:boolean, preferredPanel?:string}} LayoutContext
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
    { id:"budget", title:"Budget matches", department:"laptop", signals:["budget"], actions:["budget","product"], priority:45 },
    { id:"shortlist", title:"Recently viewed laptops", department:"laptop", signals:["shortlist"], actions:["compare"], priority:70 },
    { id:"bagTravel", title:"Pack for a trip", department:"bag", signals:["bagTravel"], actions:["choose","dimensions","review"], priority:78, placement:"side" },
    { id:"bagCommute", title:"Check your daily carry", department:"bag", signals:["bagCommute"], actions:["sleeve","organization","review"], priority:78, placement:"side" },
    { id:"shoeTrail", title:"Choose trail shoes", department:"shoe", signals:["shoeTrail"], actions:["terrain","fit","review"], priority:78, placement:"side" },
    { id:"shoeEveryday", title:"Find your everyday fit", department:"shoe", signals:["shoeEveryday"], actions:["fit","style","review"], priority:78 },
    { id:"packing", title:"Packing list", department:"bag", signals:["packing","portable"], actions:["packing"], priority:50 },
    { id:"fit", title:"Fit & sizes", department:"shoe", signals:["fit"], actions:["variants"], priority:50 }
  ];
  const ids = registry.map(item => item.id);
  /** @param {unknown} raw @returns {string[]} */
  function validateHints(raw) {
    if (!Array.isArray(raw) || raw.length > ids.length || !raw.every(id => typeof id === "string" && ids.includes(id))) return [];
    return [...new Set(raw)];
  }
  /** @param {ShoppingIntent} intent @param {LayoutContext} context @returns {Panel[]} */
  function compose(intent, context) {
    const hints = validateHints(context.hints);
    const candidates = registry.filter(component => {
      if (component.department !== context.department) return false;
      if (component.id === "budget" && (!intent.budget || intent.signals.includes("quick"))) return false;
      if (!context.hasProducts && !["quick","budget","compare"].includes(component.id)) return false;
      return component.signals.some(signal => intent.signals.includes(signal));
    });
    const panels = candidates.map(component => {
      const vote = Math.max(-1, Math.min(1, Number(context.feedback[component.id]) || 0));
      const visits = Math.min(5, Math.max(0, Number(context.history[component.id]) || 0));
      const score = component.priority + (component.id === intent.objective ? 14 : 0) +
        (intent.urgent && component.id === "quick" ? 32 : 0) + (context.preferredPanel === component.id ? 1000 : 0) + vote * 24 + visits * 2 + (hints.includes(component.id) ? 6 : 0);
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
      const component = registry.find(item => item.id === panel.id && item.department === department);
      seen.add(panel.id);
      return Boolean(component && Object.keys(panel).every(key => ["id","score","expanded","actions"].includes(key)) &&
        Number.isFinite(panel.score) && typeof panel.expanded === "boolean" && Array.isArray(panel.actions) &&
        panel.actions.length === component.actions.length && component.actions.every((action,i) => action === panel.actions[i]));
    });
  }
  return { registry, validateHints, compose, validPlan };
})();
if (typeof module === "object" && module.exports) module.exports = WebMorph;
