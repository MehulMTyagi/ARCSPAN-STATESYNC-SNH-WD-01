import { createClient } from "@supabase/supabase-js";
import { VERSION, initial, normalize, migrate, validValue, same, overlay, applyFields, uuidPattern, items, sku } from "./statesync-state.mjs";

const baseRecord = () => ({ version:VERSION, state:initial(), base:{}, queue:[], history:[], cloud:null, lastSync:null, receipt:null, updatedAt:null });
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).byteLength;
function oldCart() {
  try { return JSON.parse(localStorage.getItem("switchyard-cart-v1") || "[]"); } catch { return []; }
}
function identity(storage, key) {
  try {
    const found = storage.getItem(key);
    if (found && uuidPattern.test(found)) return found;
    const created = crypto.randomUUID();
    storage.setItem(key,created);
    return created;
  } catch { return crypto.randomUUID(); }
}
function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open("switchyard-statesync", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("sessions");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("State storage is blocked by another tab"));
  });
}
function safeRecord(data, scope) {
  const loaded = migrate(data);
  if (!loaded) {
    const record = baseRecord();
    if (scope === "guest" && !data) record.state = migrate({version:1,state:{},cart:oldCart()}).state;
    return record;
  }
  return {
    ...baseRecord(), state:normalize(loaded.state),
    base:Object.fromEntries(Object.entries(loaded.base || {}).filter(([key,value])=>validValue(key,value))),
    queue:Array.isArray(loaded.queue) ? loaded.queue.filter(op => op && uuidPattern.test(op.id) &&
      (uuidPattern.test(op.complete) || Array.isArray(op.fields) && op.fields.every(field => field &&
      typeof field.key === "string" && validValue(field.key,field.value) &&
      (field.base === null || validValue(field.key,field.base))))).slice(0,200) : [],
    history:Array.isArray(loaded.history) ? loaded.history.filter(row=>row && typeof row.reason === "string")
      .slice(0,30).map(row=>({id:row.id,reason:row.reason.slice(0,60),at:row.at,state:normalize(row.state)})) : [],
    cloud:loaded.cloud || null, lastSync:loaded.lastSync || null, receipt:loaded.receipt || null,
    updatedAt:loaded.updatedAt || null,
    localOrders:Array.isArray(loaded.localOrders) ? loaded.localOrders.filter(id=>uuidPattern.test(id)).slice(-40) : []
  };
}
function transact(db, scope, edit) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction("sessions","readwrite");
    const store = tx.objectStore("sessions");
    const get = store.get(scope);
    let result;
    get.onsuccess = () => {
      try {
        const record = safeRecord(get.result,scope);
        result = edit(record) || record;
        store.put(result,scope);
      } catch(error) { reject(error); tx.abort(); }
    };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("State save aborted"));
  });
}

const ua = navigator.userAgent;
const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
const platform = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Device";

export class StateSync extends EventTarget {
  device = identity(localStorage,"switchyard-device");
  session = identity(sessionStorage,"switchyard-session");
  record = baseRecord();
  status = "Opening local storage";
  metrics = { captureMs:null, persistMs:null, syncMs:null, restoreMs:null, recovery:null, operations:0, reconcileMs:null };
  db = null;
  scope = "guest";
  timer = 0;
  inFlight = false;
  failures = 0;
  channel = typeof BroadcastChannel === "function" ? new BroadcastChannel("switchyard-local-state") : null;
  offer = null;
  restoreOnSync = false;
  account = null;
  lastError = "";
  offlineSince = null;
  #epoch = 0;

  constructor(config) {
    super();
    this.client = config.url && config.key ? createClient(config.url,config.key,{
      auth:{ persistSession:true, autoRefreshToken:true, detectSessionInUrl:true, storageKey:"switchyard-auth" }
    }) : null;
    this.channel?.addEventListener("message",event => {
      if (this.db && event.data?.scope === this.scope && !this.inFlight) {
        this.edit(record => record,{ broadcast:false, reason:"tab" }).catch(() => {});
      }
    });
    addEventListener("online",() => {
      if (this.offlineSince !== null || this.record.queue.length) this.offlineSince = performance.now();
      this.schedule(0); this.emit("connection");
    });
    addEventListener("offline",() => { this.offlineSince = 0; this.emit("connection"); });
    addEventListener("focus",() => this.schedule(250));
    setInterval(() => this.schedule(0),10000);
  }

  get state() { return this.record.state; }

  emit(reason) {
    this.dispatchEvent(new CustomEvent("change",{detail:reason}));
  }

  async init() {
    try { this.db = await openDatabase(); }
    catch (error) { this.lastError = error.message; }
    if (!this.client) return this.switchTo(null);
    const { data } = await this.client.auth.getSession();
    await this.switchTo(data.session?.user || null);
    this.client.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (this.signingOut) return;
        if (this.account?.id !== session?.user.id) this.switchTo(session?.user || null).catch(error => this.fail(error));
      },0);
    });
  }

  async switchTo(user) {
    const epoch = ++this.#epoch;
    clearTimeout(this.timer);
    this.timer = 0;
    this.account = user;
    this.scope = user ? "user:" + user.id : "guest";
    this.record = baseRecord();
    this.offer = null;
    this.lastError = "";
    this.dismissedVersion = null;
    this.restoreOnSync = Boolean(user);
    this.status = this.db ? (user ? "Checking cloud session" : "Saved on this device") : "Local storage unavailable";
    this.emit("cleared");
    const started = performance.now();
    if (this.db) {
      try {
        const record = await transact(this.db,this.scope,r => r);
        if (epoch !== this.#epoch) return;
        this.record = record;
      } catch(error) { this.fail(error); }
    }
    this.metrics.restoreMs = performance.now()-started;
    this.emit("loaded");
    if (user) this.schedule(0);
  }

  hasSession(state) {
    return state && (state.nav?.route !== "home" || state.checkout || state.draft || state.query ||
      Object.keys(state).some(key => key.startsWith("cart.")));
  }

  async signIn(email,password,register = false) {
    if (!this.client) throw new Error("Cloud sync is unavailable on this deployment.");
    const {data,error} = await (register ? this.client.auth.signUp({email,password,options:{emailRedirectTo:location.origin}}) :
      this.client.auth.signInWithPassword({email,password}));
    if (error) throw error;
    if (data.session && this.account?.id !== data.session.user.id) await this.switchTo(data.session.user);
    return Boolean(data.session);
  }

  async sendEmailCode(email) {
    if (!this.client) throw new Error("Sign-in is unavailable.");
    const {error}=await this.client.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:location.origin}});
    if (error) throw error;
  }

  async verifyEmailCode(email,token) {
    if (!this.client) throw new Error("Sign-in is unavailable.");
    const {data,error}=await this.client.auth.verifyOtp({email,token,type:"email"});
    if (error) throw error;
    if (data.session && this.account?.id !== data.session.user.id) await this.switchTo(data.session.user);
    return Boolean(data.session);
  }

  async signOut() {
    if (!this.client) return;
    this.signingOut = true;
    try {
      await this.switchTo(null);
      const {error}=await this.client.auth.signOut({scope:"local"});
      if (error) { try { localStorage.removeItem("switchyard-auth"); } catch {} }
    } finally { this.signingOut = false; }
  }

  fail(error) {
    this.lastError = error?.message || "Unknown synchronization error";
    this.status = this.db ? "Synchronization failed" : "Local storage unavailable";
    this.emit("status");
  }

  async edit(fn,{ broadcast = true, reason = "local" } = {}) {
    const epoch = this.#epoch;
    const scope = this.scope;
    const start = performance.now();
    try {
      const record = this.db ? await transact(this.db,scope,fn) : fn(structuredClone(this.record));
      if (epoch !== this.#epoch) return null;
      this.record = record;
      this.metrics.persistMs = this.db ? performance.now()-start : null;
      if (broadcast) this.channel?.postMessage({scope});
      this.emit(reason);
      return record;
    } catch(error) {
      if (epoch === this.#epoch) this.fail(error);
      return null;
    }
  }

  async change(patch,reason,{ immediate = false, resolve = null, expectedNav = null } = {}) {
    const started = performance.now();
    const account = this.account;
    const keys = Object.keys(patch).filter(key => validValue(key,patch[key]));
    if (!keys.length) return;
    if (!["Search draft","Scroll position"].includes(reason)) this.restoreOnSync = false;
    this.offer = null;
    await this.edit(record => {
      if (expectedNav && !same(record.state.nav,expectedNav)) return record;
      const keysToWrite = keys.filter(key => resolve || !same(record.state[key],patch[key]));
      if (!keysToWrite.length) return record;
      const fields = keysToWrite.map(key => {
        const previous = [...record.queue].reverse().flatMap(op => op.fields || []).find(field => field.key === key);
        const base = resolve ? record.cloud?.state?.[key] : previous ? previous.value : record.base[key];
        return {key,base:base ?? null,value:patch[key]};
      });
      if (account) {
        const tail = record.queue.at(-1);
        if (!resolve && !immediate && fields.length === 1 && tail && !tail.sent && tail.reason === reason &&
            tail.fields?.length === 1 && tail.fields[0].key === fields[0].key) tail.fields[0].value = fields[0].value;
        else {
          if (record.queue.length >= 200) throw new Error("The offline queue is full. Reconnect before making more changes.");
          record.queue.push({ id:crypto.randomUUID(), fields, reason, at:new Date().toISOString(), ...(resolve ? {resolve} : {}) });
        }
      }
      applyFields(record.state,fields);
      record.updatedAt = new Date().toISOString();
      if (!["Search draft","Scroll position"].includes(reason)) {
        record.history.unshift({ id:crypto.randomUUID(), reason, at:record.updatedAt, state:structuredClone(record.state) });
        record.history = record.history.slice(0,30);
      }
      this.metrics.captureMs = performance.now()-started;
      return record;
    },{reason:reason === "Search draft" || reason === "Scroll position" ? "silent" : "local"});
    if (this.account) this.schedule(immediate ? 0 : 650);
  }

  schedule(delay) {
    if (!this.account || this.timer && delay) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.timer = 0; this.sync(); },delay);
  }

  async sync() {
    if (!this.account || !this.client || this.inFlight || !navigator.onLine) return;
    const started = performance.now();
    const epoch = this.#epoch;
    this.inFlight = true;
    this.status = "Synchronizing";
    this.emit("status");
    try {
      let repeat = true;
      for (let count = 0; repeat && count < 20 && epoch === this.#epoch; count++) {
        // Read and mark the oldest operation in one transaction so a crash cannot reuse its ID with new data.
        const read = await this.edit(record => {
          if (record.queue[0]) record.queue[0].sent = true;
          return record;
        },{broadcast:false,reason:"silent"});
        if (!read || epoch !== this.#epoch) break;
        const queued = read.queue[0];
        const operation = queued ? { id:queued.id, reason:queued.reason, ...(queued.complete ? {complete:queued.complete} :
          { fields:queued.fields, ...(queued.resolve ? {resolve:queued.resolve} : {}) }) } : null;
        const timeout = AbortSignal.timeout(12000);
        const {data,error} = await this.client.rpc("statesync_exchange",{
          p_device:this.device,p_session:this.session,p_browser:browser,p_platform:platform,p_operation:operation
        }).abortSignal(timeout);
        if (epoch !== this.#epoch) return;
        if (error) throw error;
        if (!data || !Number.isInteger(data.version) || !data.state || operation && data.ack?.id !== operation.id) {
          throw new Error("The server did not acknowledge synchronization.");
        }
        if (operation) this.metrics.operations++;
        const cloudState = normalize(data.state);
        let restored = false;
        const saved = await this.edit(record => {
          if (queued) record.queue = record.queue.filter(op => op.id !== queued.id);
          if (record.cloud?.version > data.version) return record;
          record.cloud = { ...data, state:data.state };
          record.lastSync = new Date().toISOString();
          if (data.ack) record.receipt = data.ack;
          for (const field of data.ack?.accepted || []) {
            record.base[field] = data.state[field] ?? null;
            if (queued?.resolve) record.state[field] = cloudState[field] ?? null;
          }
          const combined = overlay(cloudState,record.queue);
          // Restore once per account entry. Subsequent polls leave active browsing in place.
          if (this.restoreOnSync && !record.queue.length) {
            this.restoreOnSync = false;
            if (data.version) {
              record.state = combined;
              record.base = { ...data.state };
              record.updatedAt = data.updatedAt || record.updatedAt;
              restored = true;
            }
          }
          // The server cart stays shared throughout the session.
          if (!restored) {
            for (const key of Object.keys(record.state)) if (key.startsWith("cart.")) delete record.state[key];
            for (const [key,value] of Object.entries(combined)) if (key.startsWith("cart.")) record.state[key] = value;
          }
          for (const key of Object.keys(record.base)) if (key.startsWith("cart.")) delete record.base[key];
          for (const [key,value] of Object.entries(data.state)) if (key.startsWith("cart.")) record.base[key] = value;
          if (queued?.complete && data.ack?.demoTotal != null) record.state.checkout = null;
          const checkout = record.state.checkout;
          if (checkout && data.orders?.some(order => order.order_id === checkout.id)) record.state.checkout = null;
          return record;
        },{reason:"sync"});
        if (!saved) break;
        if (restored) {
          const fields = Object.keys(cloudState);
          this.metrics.recovery = { restored:fields.filter(key=>same(cloudState[key],saved.state[key])).length, expected:fields.length };
          this.metrics.restoreMs = performance.now()-started;
          this.emit("restore");
        }
        const recoveryFields = ["nav","query","draft","checkout","compare","shortlist","appearance",
          ...new Set([...Object.keys(cloudState),...Object.keys(saved.state)].filter(key=>key.startsWith("filter.")||key.startsWith("variant.")))];
        if (!restored && !queued && data.version && this.hasSession(cloudState) &&
            recoveryFields.some(key=>!same(saved.state[key],cloudState[key])) &&
            this.dismissedVersion !== data.version) {
          const latest = data.history?.[0];
          this.offer = {source:"cloud",state:cloudState,at:data.updatedAt,device:data.devices?.find(device => device.device_id === latest?.device_id)};
        }
        repeat = Boolean(saved.queue.length);
      }
      this.status = "Synchronized";
      this.lastError = "";
      this.failures = 0;
      this.metrics.syncMs = performance.now()-started;
      if (this.offlineSince > 0 && !this.record.queue.length) {
        this.metrics.reconcileMs = performance.now()-this.offlineSince;
        this.offlineSince = null;
      }
    } catch(error) {
      if (epoch !== this.#epoch) return;
      this.fail(error);
      this.failures++;
      this.schedule(Math.min(60000,1000*2**Math.min(6,this.failures)));
    } finally {
      this.inFlight = false;
      if (epoch === this.#epoch) {
        this.emit("status");
        if (this.record.queue.length && !this.failures) this.schedule(0);
      } else if (this.account) this.schedule(0);
    }
  }

  dismiss() {
    this.dismissedVersion = this.record.cloud?.version;
    this.offer = null;
    this.emit("status");
  }

  async resume(offer) {
    if (!offer) return;
    this.dismiss();
    const start = performance.now();
    const expected = normalize(offer.state);
    await this.edit(record => {
      // History intentionally keeps today's cart and checkout.
      const restricted = offer.source === "history";
      const restored = { ...expected };
      if (restricted) restored.checkout = null;
      if (this.account || restricted) {
        for (const key of Object.keys(restored)) if (key.startsWith("cart.")) delete restored[key];
        for (const [key,value] of Object.entries(record.state)) if (key.startsWith("cart.")) restored[key] = value;
      }
      if (restored.checkout && record.cloud?.orders?.some(order => order.order_id === restored.checkout.id)) restored.checkout = null;
      record.state = restored;
      if (offer.source === "cloud") record.base = { ...record.cloud?.state };
      record.updatedAt = new Date().toISOString();
      record.history.unshift({id:crypto.randomUUID(),reason:"Session recovered",at:record.updatedAt,state:structuredClone(restored)});
      record.history = record.history.slice(0,30);
      return record;
    },{reason:"restore"});
    this.metrics.restoreMs = performance.now()-start;
    const relevant = Object.keys(expected).filter(key => !key.startsWith("cart.") && (offer.source !== "history" || key !== "checkout"));
    this.metrics.recovery = { restored:relevant.filter(key => same(expected[key],this.state[key])).length, expected:relevant.length };
    this.emit("status");
  }

  async complete() {
    const checkout = this.state.checkout;
    if (!navigator.onLine || !checkout || checkout.stage !== "review") throw new Error("Connect and reopen your order review.");
    if (this.account) {
      await this.edit(record => {
        if (!record.queue.some(op => op.complete === checkout.id)) record.queue.push({
          id:checkout.id, complete:checkout.id, reason:"Demo order completed", at:new Date().toISOString()
        });
        return record;
      });
      this.schedule(0);
      return;
    }
    return this.edit(record => {
      record.localOrders ||= [];
      if (record.localOrders.includes(checkout.id)) return record;
      record.localOrders = [...record.localOrders.slice(-39),checkout.id];
      for (const [key,quantity] of Object.entries(checkout.lines)) {
        const field = "cart." + key;
        const remaining = (record.state[field] || 0)-quantity;
        if (remaining > 0) record.state[field] = remaining;
        else delete record.state[field];
      }
      record.state.checkout = null;
      return record;
    },{reason:"completed"});
  }

  describe() {
    return { device:this.device,session:this.session,browser,platform,version:this.record.cloud?.version ?? null,
      snapshotBytes:bytes(this.state),local:this.state,cloud:this.record.cloud?.state ?? null,pending:this.record.queue,
      receipt:this.record.receipt,lastSync:this.record.lastSync,status:this.status,metrics:this.metrics,
      recoveryHistory:this.record.history.map(({reason,at})=>({reason,at})),conflicts:this.record.cloud?.conflicts || [] };
  }
}

export function defaultVariant(product,state) {
  const saved = state["variant." + product.id];
  if (saved && validValue("variant." + product.id,saved)) return saved;
  const size = product.sizesByColor?.[product.colors?.[0]]?.[0] ?? product.sizes?.[0] ?? "";
  return {color:0,size:String(size),quantity:1};
}

export function checkoutLines(product,state) {
  if (!product) return Object.fromEntries(Object.entries(state).filter(([key,value])=>key.startsWith("cart.") && value)
    .map(([key,value])=>[key.slice(5),value]));
  const variant = defaultVariant(items.get(String(product.id)),state);
  return { [sku(product,variant.color,variant.size)]:variant.quantity };
}
