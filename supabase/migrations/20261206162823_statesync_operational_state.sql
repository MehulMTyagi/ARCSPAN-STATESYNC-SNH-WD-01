create schema if not exists statesync;
revoke all on schema statesync from public, anon, authenticated;

create table statesync.catalog (
  id text primary key, department text not null, price integer not null check (price > 0),
  variants jsonb not null
);
create table statesync.accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version bigint not null default 0, state jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table statesync.devices (
  user_id uuid not null references auth.users(id) on delete cascade, device_id uuid not null,
  browser text not null, platform text not null, seen_at timestamptz not null default now(),
  primary key(user_id,device_id)
);
create table statesync.sessions (
  user_id uuid not null references auth.users(id) on delete cascade, session_id uuid not null, device_id uuid not null,
  created_at timestamptz not null default now(), seen_at timestamptz not null default now(),
  primary key(user_id,session_id)
);
create table statesync.operations (
  user_id uuid not null references auth.users(id) on delete cascade, op_id uuid not null, receipt jsonb not null,
  created_at timestamptz not null default now(), primary key(user_id,op_id)
);
create table statesync.conflicts (
  user_id uuid not null references auth.users(id) on delete cascade, id uuid not null default gen_random_uuid(),
  field text not null, base_value jsonb, local_value jsonb, remote_value jsonb,
  created_at timestamptz not null default now(), resolved_at timestamptz, resolution jsonb,
  primary key(user_id,id)
);
create table statesync.history (
  user_id uuid not null references auth.users(id) on delete cascade, version bigint not null,
  snapshot jsonb not null, reason text not null, device_id uuid not null, session_id uuid not null,
  created_at timestamptz not null default now(), primary key(user_id,version)
);
create table statesync.orders (
  user_id uuid not null references auth.users(id) on delete cascade, order_id uuid not null,
  demo_total bigint not null, created_at timestamptz not null default now(), primary key(user_id,order_id)
);

alter table statesync.accounts enable row level security;
alter table statesync.devices enable row level security;
alter table statesync.sessions enable row level security;
alter table statesync.operations enable row level security;
alter table statesync.conflicts enable row level security;
alter table statesync.history enable row level security;
alter table statesync.orders enable row level security;
alter table statesync.catalog enable row level security;
create index ss_operations_recent on statesync.operations(user_id,created_at desc);
create index ss_conflicts_open on statesync.conflicts(user_id,created_at desc) where resolved_at is null;

create function statesync.safe_text(value jsonb, max_len integer) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(value) = 'string' and length(value #>> '{}') <= max_len
    and (value #>> '{}') !~ '[[:cntrl:]]' and (value #>> '{}') !~ '(\d[ -]?){13,19}', false)
$$;

create function statesync.integer_between(value jsonb, lo integer, hi integer) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(value) = 'number' and (value #>> '{}') ~ '^\d{1,8}$'
    then (value #>> '{}')::integer between lo and hi else false end
$$;

create function statesync.valid_sku(sku text) returns boolean
language sql stable set search_path = '' as $$
  select exists(select 1 from statesync.catalog c
    where c.id = split_part(sku, ':', 1) and array_length(string_to_array(sku, ':'), 1) = 3
      and c.variants -> split_part(sku, ':', 2) ? split_part(sku, ':', 3))
$$;

create function statesync.valid_field(key text, value jsonb) returns boolean
language plpgsql stable set search_path = '' as $$
declare st text := jsonb_typeof(value); t text := value #>> '{}'; n integer; field jsonb;
begin
  if key in ('query','draft','filter.use') then
    return statesync.safe_text(value, case when key = 'filter.use' then 60 else 160 end);
  elsif key in ('appearance','filter.open') then return st = 'boolean';
  elsif key = 'filter.sort' then return st = 'string' and t in ('featured','price-up','price-down','name');
  elsif key = 'filter.page' then return statesync.integer_between(value,1,30);
  elsif key in ('filter.min','filter.max','filter.capacity','filter.ram') then
    return st = 'null' or statesync.integer_between(value,0,case key when 'filter.ram' then 128 when 'filter.capacity' then 100 else 1000000 end);
  elsif key in ('compare','shortlist','filter.brands','filter.groups') and st = 'array' then
    n := jsonb_array_length(value);
    if n > (case key when 'compare' then 4 when 'shortlist' then 12 when 'filter.groups' then 5 else 20 end) then return false; end if;
    for field in select e from jsonb_array_elements(value) e loop
      if not statesync.safe_text(field,80) then return false; end if;
      if key in ('compare','shortlist') and not exists(select 1 from statesync.catalog where id = field #>> '{}') then return false; end if;
      if key = 'filter.groups' and (field #>> '{}') not in ('laptop','bag','shoe','headphone','monitor') then return false; end if;
    end loop;
    return true;
  elsif left(key,5) = 'cart.' then
    return statesync.valid_sku(substr(key,6)) and (st = 'null' or statesync.integer_between(value,1,99));
  elsif left(key,8) = 'variant.' and st = 'object' then
    return value ?& array['color','size','quantity'] and
      value - array['color','size','quantity'] = '{}' and
      statesync.integer_between(value->'color',0,20) and statesync.integer_between(value->'quantity',1,99) and
      statesync.safe_text(value->'size',8) and statesync.valid_sku(substr(key,9)||':'||(value->>'color')||':'||(value->>'size'));
  elsif key = 'nav' and st = 'object' then
    return value ?& array['route','department','product','previous','anchor','offset','tab','open','image'] and
      value - array['route','department','product','previous','anchor','offset','tab','open','image'] = '{}' and
      value->>'route' in ('home','browse','product','compare') and value->>'anchor' in ('shop','catalog','product','specs','comparison') and
      value->>'tab' in ('overview','specifications') and jsonb_typeof(value->'open') = 'boolean' and
      (jsonb_typeof(value->'department') = 'null' or value->>'department' in ('laptop','bag','shoe','headphone','monitor')) and
      (jsonb_typeof(value->'product') = 'null' or exists(select 1 from statesync.catalog where id = value->>'product' and department = value->>'department')) and
      (jsonb_typeof(value->'previous') = 'null' or exists(select 1 from statesync.catalog where id = value->>'previous')) and
      (value->>'route' <> 'product' or value->>'product' is not null) and
      statesync.integer_between(to_jsonb(abs(case when (value->>'offset') ~ '^-?\d{1,4}$' then (value->>'offset')::integer else 9999 end)),0,4000) and
      statesync.integer_between(value->'image',0,12);
  elsif key = 'checkout' then
    if st = 'null' then return true; end if;
    if st <> 'object' then return false; end if;
    if not coalesce(value ?& array['id','stage','delivery','lines'] and value - array['id','stage','delivery','lines'] = '{}' and
      (value->>'id') ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' and value->>'stage' in ('delivery','review') and
      value->>'delivery' in ('standard','pickup') and jsonb_typeof(value->'lines') = 'object',false) then return false; end if;
    select count(*) into n from jsonb_each(value->'lines');
    return n between 1 and 30 and not exists(select 1 from jsonb_each(value->'lines') e
      where not statesync.valid_sku(e.key) or not statesync.integer_between(e.value,1,99));
  end if;
  return false;
end;
$$;

create function statesync.exchange(p_device uuid, p_session uuid, p_browser text, p_platform text, p_operation jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid(); current_state jsonb; current_version bigint; changed_at timestamptz;
  v_op uuid; v_receipt jsonb; entry jsonb; accepted jsonb := '[]'; rejected jsonb := '[]'; field_key text;
  field_value jsonb; field_base jsonb; actual_value jsonb; conflict_id uuid; resolution_id uuid; reason text;
  v_order uuid; checkout jsonb; total bigint; amount integer; cart_quantity integer; stamp timestamptz := clock_timestamp();
begin
  if owner_id is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_device is null or p_session is null or not statesync.safe_text(to_jsonb(p_browser),40) or
      not statesync.safe_text(to_jsonb(p_platform),40) then raise exception 'Invalid session metadata'; end if;

  insert into statesync.accounts(user_id) values(owner_id) on conflict do nothing;
  select state,version,updated_at into current_state,current_version,changed_at
    from statesync.accounts where user_id=owner_id for update;
  insert into statesync.devices values(owner_id,p_device,p_browser,p_platform,stamp)
    on conflict(user_id,device_id) do update set seen_at=excluded.seen_at
    where statesync.devices.seen_at < stamp - interval '1 minute';
  insert into statesync.sessions(user_id,session_id,device_id,seen_at) values(owner_id,p_session,p_device,stamp)
    on conflict(user_id,session_id) do update set seen_at=excluded.seen_at
    where statesync.sessions.seen_at < stamp - interval '1 minute';

  if p_operation is not null then
    if jsonb_typeof(p_operation) <> 'object' or octet_length(p_operation::text) > 20000 or
        p_operation - array['id','fields','reason','resolve','complete'] <> '{}' then raise exception 'Invalid operation'; end if;
    v_op := (p_operation->>'id')::uuid;
    reason := p_operation->>'reason';
    if v_op is null or not coalesce(statesync.safe_text(to_jsonb(reason),60),false) then raise exception 'Invalid operation ID or label'; end if;
    select o.receipt into v_receipt from statesync.operations o where o.user_id=owner_id and o.op_id=v_op;
    if v_receipt is null then
      if (select count(*) from statesync.operations where user_id=owner_id and created_at > stamp-interval '1 minute') >= 180 then
        raise exception 'Synchronization temporarily rate limited' using errcode='P0001';
      end if;

      if p_operation->>'complete' is not null then
        v_order := (p_operation->>'complete')::uuid;
        select demo_total into total from statesync.orders where user_id=owner_id and statesync.orders.order_id=v_order;
        if total is null then
          checkout := current_state->'checkout';
          if not coalesce(checkout->>'id'=v_order::text and checkout->>'stage'='review',false) then
            raise exception 'Review the current checkout before completing it';
          end if;
          select sum(c.price*(e.value #>> '{}')::integer) into total from jsonb_each(checkout->'lines') e
            join statesync.catalog c on c.id=split_part(e.key,':',1);
          if total is null then raise exception 'Products must be rechecked'; end if;
          insert into statesync.orders values(owner_id,v_order,total,stamp);
          for field_key,amount in select 'cart.'||e.key,(e.value #>> '{}')::integer from jsonb_each(checkout->'lines') e loop
            cart_quantity := coalesce((current_state->>field_key)::integer,0);
            if cart_quantity <= amount then current_state := current_state - field_key;
            else current_state := jsonb_set(current_state,array[field_key],to_jsonb(cart_quantity-amount)); end if;
          end loop;
          current_state := jsonb_set(current_state,'{checkout}','null');
          accepted := '["checkout"]';
        end if;
      else
        if jsonb_typeof(p_operation->'fields') is distinct from 'array' or jsonb_array_length(p_operation->'fields') not between 1 and 45 or
           (select count(distinct field->>'key') from jsonb_array_elements(p_operation->'fields') field) <> jsonb_array_length(p_operation->'fields')
        then raise exception 'Invalid changes'; end if;
        resolution_id := (p_operation->>'resolve')::uuid;
        if resolution_id is not null and jsonb_array_length(p_operation->'fields') <> 1 then raise exception 'Resolve one conflict at a time'; end if;
        for entry in select e from jsonb_array_elements(p_operation->'fields') e loop
          field_key := entry->>'key';
          field_value := entry->'value';
          field_base := entry->'base';
          if jsonb_typeof(entry) <> 'object' or entry - array['key','value','base'] <> '{}' or
             not coalesce(statesync.valid_field(field_key,field_value),false) or
             (field_base is distinct from 'null' and not coalesce(statesync.valid_field(field_key,field_base),false))
          then raise exception 'Invalid operation field'; end if;
          actual_value := coalesce(current_state->field_key,'null');
          if resolution_id is not null and not exists(select 1 from statesync.conflicts where user_id=owner_id
             and id=resolution_id and field=field_key and resolved_at is null) then raise exception 'Conflict is no longer open'; end if;
          if field_key = 'checkout' and field_value <> 'null' and exists(select 1 from statesync.orders
             where user_id=owner_id and statesync.orders.order_id=(field_value->>'id')::uuid) then
            field_value := 'null';
          end if;
          if actual_value is not distinct from field_value or actual_value is not distinct from field_base then
            if left(field_key,5)='cart.' and field_value='null' then current_state := current_state - field_key;
            else current_state := jsonb_set(current_state,array[field_key],field_value); end if;
            accepted := accepted || to_jsonb(field_key);
            if resolution_id is not null then update statesync.conflicts set resolved_at=stamp,resolution=field_value
              where user_id=owner_id and id=resolution_id; end if;
          elsif resolution_id is not null then
            update statesync.conflicts set remote_value=actual_value
              where user_id=owner_id and id=resolution_id;
            rejected := rejected || to_jsonb(resolution_id);
          else
            insert into statesync.conflicts(user_id,field,base_value,local_value,remote_value)
              values(owner_id,field_key,field_base,field_value,actual_value) returning id into conflict_id;
            rejected := rejected || to_jsonb(conflict_id);
          end if;
        end loop;
      end if;

      if octet_length(current_state::text) > 40000 then raise exception 'Snapshot too large'; end if;
      if accepted <> '[]' then
        current_version := current_version + 1;
        changed_at := stamp;
        update statesync.accounts set version=current_version,state=current_state,updated_at=changed_at where user_id=owner_id;
        if reason not in ('Search draft','Scroll position') then
          insert into statesync.history values(owner_id,current_version,current_state,reason,p_device,p_session,stamp);
          delete from statesync.history where user_id=owner_id and version in (
            select version from statesync.history where user_id=owner_id order by version desc offset 40);
        end if;
      end if;
      v_receipt := jsonb_build_object('id',v_op,'version',current_version,'accepted',accepted,'conflicts',rejected,'demoTotal',total);
      insert into statesync.operations values(owner_id,v_op,v_receipt,stamp);
    end if;
  end if;

  return jsonb_build_object('state',current_state,'version',current_version,'updatedAt',changed_at,'ack',v_receipt,
    'devices',coalesce((select jsonb_agg(to_jsonb(d)-'user_id') from
      (select * from statesync.devices where user_id=owner_id order by seen_at desc limit 12) d),'[]'),
    'sessions',coalesce((select jsonb_agg(to_jsonb(s)-'user_id') from
      (select * from statesync.sessions where user_id=owner_id order by seen_at desc limit 12) s),'[]'),
    'conflicts',coalesce((select jsonb_agg(to_jsonb(c)-'user_id') from
      (select * from statesync.conflicts where user_id=owner_id and resolved_at is null order by created_at desc limit 60) c),'[]'),
    'history',coalesce((select jsonb_agg(to_jsonb(h)-'user_id') from
      (select * from statesync.history where user_id=owner_id order by version desc limit 20) h),'[]'),
    'orders',coalesce((select jsonb_agg(to_jsonb(o)-'user_id') from
      (select * from statesync.orders where user_id=owner_id order by created_at desc limit 40) o),'[]'));
end;
$$;
revoke all on function statesync.exchange(uuid,uuid,text,text,jsonb) from public, anon, authenticated;
grant usage on schema statesync to authenticated;
grant execute on function statesync.exchange(uuid,uuid,text,text,jsonb) to authenticated;

create function public.statesync_exchange(p_device uuid, p_session uuid, p_browser text, p_platform text, p_operation jsonb default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select statesync.exchange(p_device,p_session,p_browser,p_platform,p_operation)
$$;
revoke all on function public.statesync_exchange(uuid,uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.statesync_exchange(uuid,uuid,text,text,jsonb) to authenticated;

insert into statesync.catalog(id,department,price,variants) values
('sony-whch720n','headphone',8990,'{"0":[""]}'::jsonb),
('sony-ult-wear','headphone',16990,'{"0":[""]}'::jsonb),
('sony-wh1000xm5','headphone',26990,'{"0":[""]}'::jsonb),
('asus-proart-pa278qv','monitor',24990,'{"0":[""]}'::jsonb),
('asus-tuf-vg27aq','monitor',22990,'{"0":[""]}'::jsonb),
('asus-tuf-vg249q1a','monitor',13990,'{"0":[""]}'::jsonb),
('thinkpad-e14-gen-6-amd','laptop',58990,'{"0":[""]}'::jsonb),
('hp-15-fd0624tu','laptop',59990,'{"0":[""]}'::jsonb),
('thinkpad-l14-gen-5-amd','laptop',65990,'{"0":[""]}'::jsonb),
('hp-victus-15-fb3008la','laptop',86990,'{"0":[""]}'::jsonb),
('thinkpad-t14-gen-5-amd','laptop',69990,'{"0":[""]}'::jsonb),
('asus-zenbook-14-oled','laptop',81990,'{"0":[""]}'::jsonb),
('loq-15irx9','laptop',78990,'{"0":[""]}'::jsonb),
('alienware-m16-r2','laptop',169990,'{"0":[""]}'::jsonb),
('legion-5-16irx9','laptop',114990,'{"0":[""]}'::jsonb),
('asus-tuf-a15-fa507nur','laptop',89990,'{"0":[""]}'::jsonb),
('aer-city-pack-pro-2-20l','bag',17910,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-city-pack-pro-2-24l','bag',19710,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-city-pack-2','bag',13410,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-day-sling-4','bag',7110,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-travel-pack-4-28l','bag',21510,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-travel-pack-4-35l','bag',23310,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-gym-tote-2','bag',12510,'{"0":[""],"1":[""],"2":[""]}'::jsonb),
('aer-tech-sling-3','bag',10710,'{"0":[""]}'::jsonb),
('aer-day-pack-3','bag',14310,'{"0":[""]}'::jsonb),
('aer-sports-duffel','bag',11610,'{"0":[""]}'::jsonb),
('1','shoe',9990,'{"0":["42","43","44"],"1":["42","43","44"]}'::jsonb),
('2','shoe',12990,'{"0":["42","43","44"],"1":["42","43","44"]}'::jsonb),
('3','shoe',8990,'{"0":["42","43","44"],"1":["42","43","44"]}'::jsonb),
('4','shoe',10990,'{"0":["42","43","44"],"1":["42","43","44"]}'::jsonb),
('5','shoe',7990,'{"0":["42","43","44"],"1":["42","43","44"]}'::jsonb),
('mens-escalante-5-al0a85t2','shoe',12600,'{"0":["7","7.5","8","8.5","9","10","10.5","11","11.5","12.5","13","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"]}'::jsonb),
('mens-torin-9-al0a85tn','shoe',14400,'{"0":["7","7.5","8.5","9","9.5","10","10.5","11","11.5","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11.5","12","12.5","13","14","15"]}'::jsonb),
('mens-experience-flow-3-al0a85ss','shoe',13050,'{"0":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"],"1":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"]}'::jsonb),
('mens-lone-peak-9-al0a85rg','shoe',14400,'{"0":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15","16"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15","16"]}'::jsonb),
('mens-timp-6-al0a85t6','shoe',14850,'{"0":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"]}'::jsonb),
('mens-olympus-7-al0a85tk','shoe',17550,'{"0":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"],"1":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","14","15"]}'::jsonb),
('mens-vanish-carbon-3-al0a85sw','shoe',21600,'{"0":["8","8.5","9.5","10","10.5","11","12","12.5","13","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","14","15"]}'::jsonb),
('mens-vanish-tempo-2-al0a85p1','shoe',18000,'{"0":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","13","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"]}'::jsonb),
('mens-experience-wild-3-al0a85v0','shoe',14850,'{"0":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"],"1":["5","5.5","6","6.5","7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","14","15"]}'::jsonb),
('mens-voyager-al0a85sq','shoe',13950,'{"0":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"],"1":["7","7.5","8","8.5","9","9.5","10","10.5","11","11.5","12","12.5","13","14","15"]}'::jsonb);
