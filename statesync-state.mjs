import catalog from "./manufacturer-catalog.js";

export const VERSION = 2;
export const groups = ["laptop", "bag", "shoe", "headphone", "monitor"];
export const items = new Map(groups.flatMap(group => catalog[group].map(product => [String(product.id), { ...product, group }])));
export const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const anchors = ["shop", "catalog", "product", "specs", "comparison"];
export const deliveryChoices = ["standard", "pickup"];
export const label = { query:"Search", draft:"Search draft", nav:"Browsing position", compare:"Comparison", shortlist:"Shortlist", checkout:"Checkout", appearance:"Display preferences" };

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function text(value, limit) {
  return typeof value === "string" && value.length <= limit && ![...value].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) &&
    !/(?:\d[ -]?){13,19}(?!\d)/.test(value);
}
function integer(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}
export function idList(value, limit = 12) {
  return Array.isArray(value) && value.length <= limit && value.every(id => typeof id === "string" && items.has(id)) && new Set(value).size === value.length;
}
export function sku(product, color = 0, size = "") {
  return [String(product.id), color, size].join(":");
}
export function parseSku(value) {
  if (typeof value !== "string") return null;
  const [id, colorText, size, ...rest] = value.split(":");
  const product = items.get(id);
  const color = Number(colorText);
  if (!product || rest.length || size === undefined || !/^\d{1,2}$/.test(colorText) ||
      !integer(color, 0, Math.max(0, (product.colors?.length || 1) - 1))) return null;
  const sizes = product.sizesByColor?.[product.colors?.[color]] ?? product.sizes ?? [];
  if (sizes.length ? !sizes.some(option => String(option) === size) : size !== "") return null;
  return { product, color, size };
}
export const initial = () => ({
  query:"", draft:"", nav:{ route:"home", department:null, product:null, previous:null, anchor:"shop", offset:0, tab:"overview", open:false, image:0 },
  "filter.min":null, "filter.max":null, "filter.brands":[], "filter.groups":[], "filter.ram":null, "filter.capacity":null,
  "filter.use":"", "filter.sort":"featured", "filter.page":1, "filter.open":false, compare:[], shortlist:[],
  checkout:null, appearance:false
});
const only = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key)) && keys.every(key => Object.hasOwn(value,key));

export function validValue(key, value) {
  if (["query","draft"].includes(key)) return text(value, 160);
  if (key === "nav") return only(value, ["route","department","product","previous","anchor","offset","tab","open","image"]) &&
    ["home","browse","product","compare"].includes(value.route) && (value.department === null || groups.includes(value.department)) &&
    (value.product === null || items.has(value.product) && items.get(value.product).group === value.department) &&
    (value.previous === null || items.has(value.previous)) && anchors.includes(value.anchor) &&
    integer(value.offset,-4000,4000) && ["overview","specifications"].includes(value.tab) &&
    typeof value.open === "boolean" && integer(value.image,0,12) && (value.route !== "product" || value.product !== null);
  if (key === "compare" || key === "shortlist") return idList(value, key === "compare" ? 4 : 12);
  if (key === "appearance" || key === "filter.open") return typeof value === "boolean";
  if (["filter.min","filter.max","filter.ram","filter.capacity"].includes(key)) return value === null || integer(value,0,key === "filter.ram" ? 128 : key === "filter.capacity" ? 100 : 1000000);
  if (key === "filter.brands") return Array.isArray(value) && value.length <= 20 && value.every(brand => text(brand,40));
  if (key === "filter.groups") return Array.isArray(value) && value.length <= groups.length && value.every(group => groups.includes(group));
  if (key === "filter.use") return text(value,60);
  if (key === "filter.sort") return ["featured","price-up","price-down","name"].includes(value);
  if (key === "filter.page") return integer(value,1,30);
  if (key.startsWith("cart.")) return Boolean(parseSku(key.slice(5))) && (value === null || integer(value,1,99));
  if (key.startsWith("variant.")) {
    const product = items.get(key.slice(8));
    return Boolean(product && only(value,["color","size","quantity"]) && integer(value.color,0,20) &&
      integer(value.quantity,1,99) && text(value.size,8) && parseSku(sku(product,value.color,value.size)));
  }
  if (key === "checkout") return value === null || only(value,["id","stage","delivery","lines"]) &&
    uuidPattern.test(value.id) && ["delivery","review"].includes(value.stage) && deliveryChoices.includes(value.delivery) &&
    object(value.lines) && Object.keys(value.lines).length > 0 && Object.keys(value.lines).length <= 30 &&
    Object.entries(value.lines).every(([key, quantity]) => validValue("cart." + key, quantity) && quantity !== null);
  return false;
}
export function normalize(value) {
  const state = initial();
  if (!object(value)) return state;
  for (const [key,data] of Object.entries(value).slice(0,240)) {
    if (validValue(key,data)) state[key] = data;
  }
  return state;
}
export function migrate(record) {
  if (!object(record) || ![1,VERSION].includes(record.version)) return null;
  const state = normalize(record.state);
  if (record.version === 1 && Array.isArray(record.cart)) {
    for (const line of record.cart) {
      const product = items.get(String(line?.id));
      if (!product) continue;
      const key = "cart." + sku(product, Math.max(0, product.colors?.indexOf(line.color) ?? 0), line.size ?? "");
      if (validValue(key,line.quantity)) state[key] = line.quantity;
    }
  }
  return { ...record, version:VERSION, state };
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!object(value)) return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key,canonical(value[key])]));
}
export const same = (a,b) => JSON.stringify(canonical(a ?? null)) === JSON.stringify(canonical(b ?? null));
export const cartLines = state => Object.entries(state).filter(([key,value]) => key.startsWith("cart.") && value)
  .map(([key,quantity]) => ({ key:key.slice(5), quantity, ...parseSku(key.slice(5)) })).filter(line => line.product);

export function applyFields(state, fields) {
  for (const {key,value} of fields) {
    if (key.startsWith("cart.") && value === null) delete state[key];
    else state[key] = value;
  }
  return state;
}
export function overlay(server, queue) {
  return queue.reduce((state,operation) => applyFields(state,operation.fields),normalize(server));
}
