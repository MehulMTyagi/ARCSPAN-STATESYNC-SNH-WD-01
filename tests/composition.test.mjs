import { test } from "node:test";
import assert from "node:assert/strict";
import engine from "../webmorph.js";

const desktop = { department:"laptop", compact:false, width:1440, hasProducts:true, feedback:{}, history:{}, hints:[] };

test("intent normalization bounds constraints and drops unregistered signals", () => {
  const intent = engine.normalizeIntent({ objective:"work", signals:["work","portable"], expertise:"expert",
    categories:["bag","unknown","laptop","bag"], urgent:true, budget:"100000",
    constraints:{ ram:"16", ssd:-1, color:"Navy", customHtml:"<b>bad</b>", sizeSystem:"unknown" }, readable:true });
  assert.deepEqual(intent.categories, ["laptop","bag"]);
  assert.deepEqual(intent.constraints, { ram:16, color:"Navy" });
  assert.equal(intent.budget, 100000);
  assert.equal(intent.urgency, "urgent");
  assert.equal(intent.readable, true);
  assert.equal(intent.expertise, "expert");
  assert.deepEqual(engine.normalizeIntent({ signals:["work","someOtherComponent"] }).signals, []);
  assert.equal(engine.validAssistantFilters({ budget:"42000" }), false);
  assert.equal(engine.validAssistantFilters({ budget:42000, ram:null }), true);
  assert.equal(engine.validAssistantFilters({ unknown:null }), false);
});

test("an unseen goal produces registered components with spans and navigation", () => {
  const intent = engine.normalizeIntent({ objective:"portable", categories:["laptop","bag"],
    signals:["bundle","portable","tradeoffs","budget","specs"], expertise:"expert", budget:100000 });
  const schema = engine.composeSchema(intent, desktop);
  assert.equal(engine.validSchema(schema, intent, desktop), true);
  assert.deepEqual(new Set(schema.panels.map(panel => panel.id)), new Set(["bundle","portable","tradeoffs","budget","specs"]));
  assert.equal(schema.columns, 2);
  assert.deepEqual(schema.navigation.map(item => item.id), schema.panels.map(item => item.id));
  assert.equal(schema.panels.find(panel => panel.id === "tradeoffs").span, 2);
  assert.equal(schema.panels.filter(panel => panel.span === 1).length > 0, true);

  const mobile = engine.composeSchema(intent, { ...desktop, width:390, compact:true });
  assert.equal(mobile.columns, 1);
  assert.equal(mobile.panels.filter(panel => panel.expanded).length, 1);
  const standard = engine.composeSchema(intent, { ...desktop, standard:true });
  assert.deepEqual(standard.panels, []);
  assert.equal(standard.regions.showcase, true);
});

test("trust validation rejects an injected action, URL or region change", () => {
  const intent = engine.normalizeIntent({ objective:"portable", signals:["portable"] });
  const schema = engine.composeSchema(intent, desktop);
  for (const change of [
    value => value.panels[0].actions.push("unknown"),
    value => { value.navigation[0].target = "https://example.com"; },
    value => { value.regions.purchase = false; },
    value => { value.panels[0].span = 9; }
  ]) {
    const altered = structuredClone(schema);
    change(altered);
    assert.equal(engine.validSchema(altered, intent, desktop), false);
  }
});

test("urgency shortens the workflow and delivery requires a target", () => {
  const signals = ["quick","portable","budget","delivery"];
  const intent = engine.normalizeIntent({ objective:"quick", signals, budget:60000, urgent:true });
  const withoutTarget = engine.composeSchema(intent, desktop);
  assert.deepEqual(withoutTarget.panels.map(panel => panel.id), ["quick","portable"]);
  assert.equal(withoutTarget.regions.showcase, false);
  assert.equal(withoutTarget.regions.purchase, false);
  const withTarget = engine.composeSchema({ ...intent, deadline:"today" }, desktop);
  assert.equal(withTarget.panels.some(panel => panel.id === "delivery"), true);
  assert.equal(withTarget.panels.filter(panel => panel.expanded).length, 1);
});
