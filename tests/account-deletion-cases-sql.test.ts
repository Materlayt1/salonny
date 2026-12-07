import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { expect, it } from "vitest";

it("scopes deletion cases to platform admins and verifies removal before retaining a minimal receipt", async () => {
  const db = new PGlite();
  const uuid = (n: number) => `44000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const [admin, customer, otherAdmin, request, protectedRequest, reference, anotherReference] = [1, 2, 3, 4, 5, 6, 7].map(uuid);
  const actor = (id: string) => db.query("select set_config('test.actor',$1,false)", [id]);
  const list = (completed = false) => db.query<{ request_id: string; subject_user_id: string | null; status: string; identity_removed: boolean; verification_reference: string | null }>(
    "select * from list_account_deletion_cases($1,0)", [completed],
  );
  const start = (id: string) => db.query("select start_account_deletion_case($1)", [id]);
  const finish = (ref: string, reviewed = true, sent = true) =>
    db.query("select finish_account_deletion_case($1,$2,$3,$4)", [request, ref, reviewed, sent]);
  try {
    await db.exec(`
      create role anon; create role authenticated; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('test.actor',true),'')::uuid $$;
      create table public.users(id uuid primary key references auth.users on delete cascade, role text, deleted_at timestamptz);
      create table public.account_deletion_requests(id uuid primary key, user_id uuid references public.users on delete cascade,
        status text not null, requested_at timestamptz not null default now());
      create function public.is_admin() returns boolean language sql stable security definer set search_path=''
        as $$select exists(select 1 from public.users where id=auth.uid() and role='ADMIN' and deleted_at is null)$$;
      create function public.lock_business_owner_lifecycle(uuid) returns void language plpgsql as $$begin end;$$;
      insert into auth.users values ('${admin}'),('${customer}'),('${otherAdmin}');
      insert into public.users(id,role) values ('${admin}','ADMIN'),('${customer}','CUSTOMER'),('${otherAdmin}','ADMIN');
      insert into account_deletion_requests(id,user_id,status) values
        ('${request}','${customer}','requested'),('${protectedRequest}','${otherAdmin}','requested');
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/202612070044_account_deletion_cases.sql", import.meta.url), "utf8"));
    await db.exec("set role anon");
    await expect(list()).rejects.toThrow(/permission denied/);
    await db.exec("set role authenticated");
    await actor(customer);
    await expect(list()).rejects.toThrow(/forbidden/);
    await expect(start(request)).rejects.toThrow(/forbidden/);
    await expect(db.query("select * from account_deletion_cases")).rejects.toThrow(/permission denied/);
    await actor(admin);
    await expect(start(protectedRequest)).rejects.toThrow(/protected_account/);
    expect((await list()).rows).toHaveLength(2);
    await start(request);
    await start(request);
    expect((await list()).rows.find((row) => row.request_id === request)).toMatchObject({ status: "processing", identity_removed: false });
    await expect(finish(reference)).rejects.toThrow(/account_still_present/);
    await db.exec("reset role");
    await db.query("update users set deleted_at=now() where id=$1", [customer]);
    await expect(finish(reference)).rejects.toThrow(/account_still_present/);
    // The operator's identity deletion is simulated only in this isolated fixture.
    await db.query("delete from auth.users where id=$1", [customer]);
    expect((await list()).rows.find((row) => row.request_id === request)).toMatchObject({ identity_removed: true });
    await expect(finish(reference, true, false)).rejects.toThrow(/verification_required/);
    await finish(reference);
    await finish(reference);
    await expect(finish(anotherReference)).rejects.toThrow(/case_already_completed/);
    expect((await list(true)).rows).toEqual([expect.objectContaining({
      request_id: request, subject_user_id: null, status: "completed", verification_reference: reference,
    })]);
    expect((await list()).rows.map((row) => row.request_id)).toEqual([protectedRequest]);
  } finally {
    await db.close();
  }
}, 20_000);
