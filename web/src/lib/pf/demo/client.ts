import type { SupabaseClient } from "@supabase/supabase-js";
import type { DemoPart, DemoRow, DemoTables, DemoRpc } from "./base";

// A stand-in for the Supabase client, for the demo Plant Factory. It answers the
// queries lib/pf makes (select, eq, in, order, limit, single, maybeSingle, counts)
// from the demo's rows, and refuses every write, so the demo cannot touch the
// database: it never even holds a connection to it.

/** The message every write gets. erpMessage() has its Indonesian. */
export const DEMO_READ_ONLY = "This view is for looking only: changes are not saved.";

type Error = { code: string; message: string; details: string; hint: string };
type Result = { data: unknown; error: Error | null; count: number | null; status: number; statusText: string };

const ok = (data: unknown, count: number | null = null): Result => ({ data, error: null, count, status: 200, statusText: "OK" });
const fail = (code: string, message: string): Result => ({ data: null, error: { code, message, details: "", hint: "" }, count: null, status: 400, statusText: "Bad Request" });
export const readOnly = () => fail("DEMO", DEMO_READ_ONLY);
/** What a request for a stored file gets. erpMessage() has its Indonesian. */
export const NO_FILES = "This view has no stored files.";

type Filter = (row: DemoRow) => boolean;
type Order = { column: string; ascending: boolean; nullsFirst: boolean };

function compare(a: unknown, b: unknown): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "boolean" && typeof b === "boolean") return Number(a) - Number(b);
  return String(a).localeCompare(String(b), "en", { numeric: true });
}

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private max: number | null = null;
  private one: "single" | "maybe" | null = null;
  private countOnly = false;
  private counting = false;
  private write = false;

  constructor(
    private readonly rows: DemoRow[] | undefined,
    private readonly table: string,
  ) {}

  select(_columns = "*", options: { count?: string; head?: boolean } = {}) {
    this.counting = !!options.count;
    this.countOnly = !!options.head;
    return this;
  }
  insert() {
    this.write = true;
    return this;
  }
  update() {
    this.write = true;
    return this;
  }
  upsert() {
    this.write = true;
    return this;
  }
  delete() {
    this.write = true;
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value);
    return this;
  }
  neq(column: string, value: unknown) {
    this.filters.push((r) => r[column] !== value);
    return this;
  }
  in(column: string, values: readonly unknown[]) {
    this.filters.push((r) => values.includes(r[column]));
    return this;
  }
  is(column: string, value: unknown) {
    this.filters.push((r) => (r[column] ?? null) === value);
    return this;
  }
  gte(column: string, value: unknown) {
    this.filters.push((r) => r[column] != null && compare(r[column], value) >= 0);
    return this;
  }
  lte(column: string, value: unknown) {
    this.filters.push((r) => r[column] != null && compare(r[column], value) <= 0);
    return this;
  }
  gt(column: string, value: unknown) {
    this.filters.push((r) => r[column] != null && compare(r[column], value) > 0);
    return this;
  }
  lt(column: string, value: unknown) {
    this.filters.push((r) => r[column] != null && compare(r[column], value) < 0);
    return this;
  }
  order(column: string, options: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    const ascending = options.ascending ?? true;
    // Postgres puts nulls last going up and first going down.
    this.orders.push({ column, ascending, nullsFirst: options.nullsFirst ?? !ascending });
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  single() {
    this.one = "single";
    return this;
  }
  maybeSingle() {
    this.one = "maybe";
    return this;
  }

  run(): Result {
    if (this.write) return readOnly();
    if (!this.rows) return fail("PGRST205", `This view has no table ${this.table}.`);
    let out = this.rows.filter((r) => this.filters.every((f) => f(r)));
    if (this.orders.length) {
      out = [...out].sort((a, b) => {
        for (const o of this.orders) {
          const x = a[o.column];
          const y = b[o.column];
          if (x == null || y == null) {
            if (x == null && y == null) continue;
            return (x == null) === o.nullsFirst ? -1 : 1;
          }
          const c = compare(x, y);
          if (c !== 0) return o.ascending ? c : -c;
        }
        return 0;
      });
    }
    const count = out.length;
    if (this.max !== null) out = out.slice(0, this.max);
    if (this.countOnly) return ok(null, count);
    // Copies, so a page that changes what it got cannot change the demo.
    const copy = out.map((r) => structuredClone(r));
    if (this.one) {
      if (copy.length === 1) return ok(copy[0]);
      if (copy.length === 0 && this.one === "maybe") return ok(null);
      return fail("PGRST116", "JSON object requested, multiple (or no) rows returned");
    }
    return ok(copy, this.counting ? count : null);
  }

  then<A = Result, B = never>(resolve?: ((value: Result) => A | PromiseLike<A>) | null, reject?: ((reason: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.run()).then(resolve, reject);
  }
}

/** The demo's answers, merged from its parts. Later parts add to, never replace, a table. */
export function mergeParts(parts: readonly DemoPart[]): { tables: DemoTables; rpc: Record<string, DemoRpc> } {
  const tables: DemoTables = {};
  const rpc: Record<string, DemoRpc> = {};
  for (const p of parts) {
    for (const [name, rows] of Object.entries(p.tables)) tables[name] = [...(tables[name] ?? []), ...rows];
    Object.assign(rpc, p.rpc ?? {});
  }
  return { tables, rpc };
}

export function createDemoClient({ tables, rpc }: { tables: DemoTables; rpc: Record<string, DemoRpc> }): SupabaseClient {
  const storage = {
    from: () => ({
      createSignedUrl: async () => fail("DEMO", NO_FILES),
      createSignedUrls: async (paths: string[]) => ok(paths.map((path) => ({ path, signedUrl: "", error: NO_FILES }))),
      upload: async () => readOnly(),
      remove: async () => readOnly(),
    }),
  };
  const client = {
    from: (table: string) => new Query(tables[table], table),
    // Functions that only read are answered; anything else is a write, and refused.
    rpc: (name: string, args: Record<string, unknown> = {}) => {
      const answer = rpc[name];
      return Promise.resolve(answer ? ok(structuredClone(answer(args))) : readOnly());
    },
    storage,
  };
  return client as unknown as SupabaseClient;
}
