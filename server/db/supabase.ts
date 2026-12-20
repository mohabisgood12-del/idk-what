// Minimal Supabase PostgREST client (no SDK dependency).
// Uses the service-role key, so this module MUST only ever be imported by server code.

export interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export function supabaseConfigFromEnv(env: NodeJS.ProcessEnv = process.env): SupabaseConfig | null {
  const url = env.SUPABASE_URL?.trim().replace(/\/+$/, '');
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;
  if (!/^https?:\/\//i.test(url)) return null;
  return { url, serviceRoleKey };
}

export class SupabaseRestError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SupabaseRestError';
    this.status = status;
  }
}

type Primitive = string | number | boolean | null;

function encodeInValue(value: string): string {
  // PostgREST `in.(...)` list: values are double-quoted with backslash/quote escapes.
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export class SupabaseRestClient {
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly pageSize: number;

  constructor(config: SupabaseConfig, pageSize = 1000) {
    this.baseUrl = `${config.url.replace(/\/+$/, '')}/rest/v1`;
    this.headers = {
      apikey: config.serviceRoleKey,
      Authorization: `Bearer ${config.serviceRoleKey}`,
      Accept: 'application/json',
    };
    this.pageSize = pageSize;
  }

  private async request(path: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<Response> {
    const res = await fetch(`${this.baseUrl}/${path}`, {
      ...init,
      headers: { ...this.headers, ...(init.headers ?? {}) },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new SupabaseRestError(res.status, `Supabase ${init.method ?? 'GET'} ${path.split('?')[0]} failed (${res.status}): ${text.slice(0, 300)}`);
    }
    return res;
  }

  /** Fetch every row of a table, paginating with Range headers. */
  async selectAll<T = Record<string, unknown>>(table: string, orderBy?: string): Promise<T[]> {
    const rows: T[] = [];
    const order = orderBy ? `&order=${encodeURIComponent(orderBy)}` : '';
    for (let page = 0; page < 10_000; page += 1) {
      const from = page * this.pageSize;
      const to = from + this.pageSize - 1;
      const res = await this.request(`${encodeURIComponent(table)}?select=*${order}`, {
        method: 'GET',
        headers: { Range: `${from}-${to}`, 'Range-Unit': 'items' },
      });
      const chunk = (await res.json()) as T[];
      rows.push(...chunk);
      if (chunk.length < this.pageSize) break;
    }
    return rows;
  }

  /** Insert or update rows (merge-duplicates upsert on the given conflict target). */
  async upsert(table: string, rows: Record<string, unknown>[], onConflict: string): Promise<void> {
    if (rows.length === 0) return;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      await this.request(`${encodeURIComponent(table)}?on_conflict=${encodeURIComponent(onConflict)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify(batch),
      });
    }
  }

  /** Delete rows whose `column` value is in `values`. */
  async deleteIn(table: string, column: string, values: string[]): Promise<void> {
    if (values.length === 0) return;
    for (let i = 0; i < values.length; i += 100) {
      const batch = values.slice(i, i + 100);
      const list = batch.map((v) => encodeURIComponent(encodeInValue(v))).join(',');
      await this.request(`${encodeURIComponent(table)}?${encodeURIComponent(column)}=in.(${list})`, {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' },
      });
    }
  }
}
