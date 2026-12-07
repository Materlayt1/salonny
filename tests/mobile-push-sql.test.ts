import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("routes opted-in transactional events, scopes device changes and prevents stale queued reminders", async () => {
  const db = new PGlite();
  const uuid = (value: number) => `43000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
  const [customer, manager, outsider, business, appointment, installation, managerInstall, lease, waiter, entry, review] =
    Array.from({ length: 11 }, (_, index) => uuid(index + 1));
  const customerToken = "ExpoPushToken[testCustomer]";
  const managerToken = "ExpoPushToken[testManager]";
  const claim = () => db.query<{ id: string; expo_token: string; ticket: string | null }>("select * from claim_mobile_push($1,100)", [lease]);
  const count = async (sql: string) => Number((await db.query<{ count: number }>(sql)).rows[0].count);

  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role; create schema auth;
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('test.actor', true), '')::uuid$$;
      create table users(id uuid primary key, deleted_at timestamptz);
      create table businesses(id uuid primary key, owner_user_id uuid, status text);
      create table business_members(user_id uuid, business_id uuid, role text, active boolean);
      create table notifications(id uuid primary key default gen_random_uuid(), user_id uuid, business_id uuid,
        appointment_id uuid, type text, title text, body text, data jsonb default '{}');
      create table notification_preferences(user_id uuid primary key, push_enabled boolean);
      create table appointments(id uuid primary key, business_id uuid, customer_user_id uuid, status text, starts_at timestamptz);
      create table reviews(id uuid primary key, customer_user_id uuid, business_id uuid,
        appointment_id uuid, moderation_status text, business_reply text);
      create table customers(id uuid primary key, user_id uuid, business_id uuid);
      create table waitlist_entries(id uuid primary key, customer_id uuid, business_id uuid, status text, offer_expires_at timestamptz);
      create table account_deletion_requests(user_id uuid, status text);
      create function lock_business_owner_lifecycle(uuid) returns void language plpgsql as $$begin end;$$;
      insert into users(id) values ('${customer}'), ('${manager}'), ('${outsider}');
      insert into businesses values ('${business}', '${manager}', 'pending_review');
      insert into business_members values ('${manager}', '${business}', 'MANAGER', true);
      insert into appointments values ('${appointment}', '${business}', '${customer}', 'confirmed', now() + interval '45 minutes');
      insert into reviews values ('${review}', '${customer}', '${business}', '${appointment}', 'approved', null);
      insert into customers values ('${waiter}', '${customer}', '${business}');
      insert into waitlist_entries values ('${entry}', '${waiter}', '${business}', 'waiting', null);
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/202612070043_mobile_push.sql", import.meta.url), "utf8"));
    await db.exec("set role authenticated");
    await expect(db.query("select * from mobile_push_devices")).rejects.toThrow(/permission denied/);
    await expect(claim()).rejects.toThrow(/permission denied/);
    await db.exec("reset role; set role service_role");
    await db.query("select set_mobile_push_device($1,$2,$3,'android')", [customer, installation, customerToken]);
    await db.query("select set_mobile_push_device($1,$2,$3,'ios')", [manager, managerInstall, managerToken]);
    await db.query("select set_mobile_push_device($1,$2,null,null)", [outsider, installation]);
    await db.exec("reset role");

    await db.exec(`
      insert into notifications(user_id,type,title,body) values
        ('${customer}', 'campaign_offer', 'kampanya', 'kampanya'),
        ('${customer}', 'appointment_confirmed', 'başlık', 'gizli müşteri bilgisi'),
        ('${outsider}', 'appointment_confirmed', 'başlık', 'izinsiz');
      update businesses set status='published' where id='${business}';
      update reviews set business_reply='Yanıt' where id='${review}';
      update waitlist_entries set status='offered', offer_expires_at=now()+interval '10 minutes' where id='${entry}';
      select maintain_mobile_push();
      select maintain_mobile_push();
    `);
    expect(await count("select count(*) from notifications where type like '%reminder'")).toBe(2);
    expect(await count("select count(*) from mobile_push_jobs")).toBe(6);

    await db.exec(`
      update waitlist_entries set status='accepted' where id='${entry}';
      update appointments set status='cancelled' where id='${appointment}';
    `);
    const first = (await claim()).rows;
    expect(first.map((row) => row.expo_token).sort()).toEqual([customerToken, customerToken, managerToken, managerToken, managerToken].sort());
    expect((await claim()).rows).toHaveLength(0);

    const selected = first.find((row) => row.expo_token === customerToken)!;
    await db.query("select resolve_mobile_push($1,$2)", [lease, JSON.stringify([{ id: selected.id, action: "retry", ticket: "fixture-ticket" }])]);
    await db.query("update mobile_push_jobs set run_at=now() where id=$1", [selected.id]);
    expect((await claim()).rows[0].ticket).toBe("fixture-ticket");
    await db.query("select resolve_mobile_push($1,$2)", [lease, JSON.stringify([{ id: selected.id, action: "unregister" }])]);
    expect(await count(`select count(*) from mobile_push_devices where user_id='${customer}'`)).toBe(0);

    await db.query("select set_mobile_push_device($1,$2,$3,'ios')", [outsider, managerInstall, managerToken]);
    expect(await count(`select count(*) from mobile_push_devices where user_id='${manager}'`)).toBe(0);
    expect(await count("select count(*) from mobile_push_jobs")).toBe(0);
    await db.query("insert into account_deletion_requests values($1,'requested')", [outsider]);
    expect(await count("select count(*) from mobile_push_devices")).toBe(0);
    await expect(db.query("select set_mobile_push_device($1,$2,$3,'ios')", [outsider, managerInstall, managerToken]))
      .rejects.toThrow(/push_account_unavailable/);
  } finally {
    await db.close();
  }
}, 20_000);
