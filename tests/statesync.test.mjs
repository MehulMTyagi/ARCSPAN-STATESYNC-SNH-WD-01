import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { normalize, migrate, validValue } from "../statesync-state.mjs";

const migration = new URL("../supabase/migrations/20261206162823_statesync_operational_state.sql", import.meta.url);
const one = "10000000-0000-4000-8000-000000000001";
const two = "10000000-0000-4000-8000-000000000002";
const laptop = "thinkpad-e14-gen-6-amd:0:";
const bag = "aer-city-pack-pro-2-20l:0:";
const change = (key,base,value) => ({key,base,value});
const op = (fields,reason="State changed") => ({id:crypto.randomUUID(),fields,reason});

test("versioned browser state restores only known safe fields and migrates legacy carts", () => {
  const record = migrate({version:1,state:{query:"laptop",password:"secret"},cart:[{id:"thinkpad-e14-gen-6-amd",quantity:2}]});
  assert.equal(record.version,2);
  assert.equal(record.state["cart." + laptop],2);
  assert.equal(record.state.password,undefined);
  assert.equal(normalize({draft:"4111 1111 1111 1111"}).draft,"");
  assert.equal(migrate({version:999,state:{}}),null);
  assert.equal(validValue("cart.missing:0:",1),false);
});

test("PostgreSQL transaction merges, detects conflicts, isolates accounts and deduplicates demo orders", async t => {
  const db = new PGlite();
  t.after(()=>db.close());
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('ss.uid',true),'')::uuid$$;
    create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;`);
  await db.exec(await readFile(migration,"utf8"));
  await db.query("insert into auth.users values ($1),($2)",[one,two]);
  await db.exec("set role authenticated");
  const actors = { a:[one,crypto.randomUUID(),crypto.randomUUID()], b:[one,crypto.randomUUID(),crypto.randomUUID()],
    other:[two,crypto.randomUUID(),crypto.randomUUID()] };
  async function sync({actor="a",operation=null}={}) {
    const [uid,device,session] = actors[actor];
    await db.query("select set_config('ss.uid',$1,false)",[uid]);
    return (await db.query("select public.statesync_exchange($1,$2,'Chrome','Windows',$3) as response",[device, session, operation])).rows[0].response;
  }
  const first = op([change("cart." + laptop,null,1),change("filter.min",null,10000)]);
  const a = await sync({operation:first});
  assert.equal(a.version,1);
  assert.equal((await sync({operation:first})).version,1);
  const b = await sync({actor:"b",operation:op([change("cart." + bag,null,1),change("filter.min",null,20000),change("filter.max",null,90000)])});
  assert.equal(b.state["cart." + laptop],1);
  assert.equal(b.state["cart." + bag],1);
  assert.equal(b.state["filter.max"],90000);
  assert.equal(b.state["filter.min"],10000);
  assert.equal(b.conflicts.length,1);
  const conflict = b.conflicts[0];
  assert.equal((await sync({actor:"other"})).version,0);
  await assert.rejects(sync({actor:"other",operation:{...op([change("filter.min",null,20000)]),resolve:conflict.id}}), /no longer open/);
  const fixed = await sync({actor:"b",operation:{...op([change("filter.min",10000,20000)]),resolve:conflict.id}});
  assert.equal(fixed.state["filter.min"],20000);
  assert.deepEqual(fixed.conflicts,[]);
  const id = crypto.randomUUID();
  const checkout = {id,stage:"review",delivery:"pickup",lines:{[laptop]:1}};
  await sync({operation:op([change("checkout",null,checkout)])});
  const completed = await sync({operation:{id,complete:id,reason:"Demo order completed"}});
  assert.equal(completed.orders.length,1);
  assert.equal(completed.ack.demoTotal,58990);
  assert.equal(completed.state.checkout,null);
  assert.equal(completed.state["cart." + laptop],undefined);
  assert.equal(completed.state["cart." + bag],1);
  const retried = await sync({actor:"b",operation:{id:crypto.randomUUID(),complete:id,reason:"Order retry"}});
  assert.equal(retried.orders.length,1);
  assert.equal(retried.version,completed.version);
  await assert.rejects(sync({operation:op([change("query",null,"4111111111111111")])}), /Invalid operation field/);
  await db.exec("reset role; set role anon;");
  await assert.rejects(db.query("select public.statesync_exchange($1,$1,'Chrome','Windows')",[one]), /permission denied/);
});
