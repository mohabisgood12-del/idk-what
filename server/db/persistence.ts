// Supabase persistence for the in-memory AppStore.
//
// Strategy: the application keeps its fast synchronous in-memory store, while this module
//   * loads all persisted rows into the store at startup, and
//   * diff-syncs every collection back to Supabase Postgres after mutations (debounced),
//     plus a periodic safety sync and a graceful flush on shutdown.
//
// Every table is keyed by a stable text id, so diffing is a simple map comparison. Keys that
// disappeared are deleted; new/changed rows are upserted. All writes are fire-and-forget from
// the request path: persistence failures are logged and retried, never surfaced to clients.
import type {
  AppStore,
  StoredAppState,
  StoredAuditLog,
  StoredBookmark,
  StoredNotification,
  StoredQuestProgress,
  StoredQuizResult,
  StoredResetToken,
  StoredSession,
  StoredSubmission,
  StoredUser,
} from '../store.ts';
import { SupabaseRestClient, supabaseConfigFromEnv, type SupabaseConfig } from './supabase.ts';

type Row = Record<string, unknown>;
interface Entry {
  /** value used for single-column deletes (only needed for single-key tables) */
  keyValue?: string;
  row: Row;
}
type Snapshot = Map<string, Entry>;

interface Collection {
  table: string;
  /** conflict target for upsert */
  conflict: string;
  orderBy?: string;
  /** column used for deletes; undefined = deletions handled by ON DELETE CASCADE */
  deleteColumn?: string;
  load: (rows: Row[], store: AppStore) => void;
  snapshot: (store: AppStore) => Snapshot;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : v == null ? '' : String(v));
const optStr = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const num = (v: unknown): number => (typeof v === 'number' ? v : Number(v) || 0);

function toRowMap(entries: Snapshot): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, e] of entries) out.set(k, JSON.stringify(e.row));
  return out;
}

function buildCollections(): Collection[] {
  return [
    {
      table: 'app_users',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          const user: StoredUser = {
            id: str(r.id),
            email: str(r.email),
            passwordHash: str(r.password_hash),
            displayName: str(r.display_name),
            role: str(r.role) as StoredUser['role'],
            preferredLanguage: str(r.preferred_language) as StoredUser['preferredLanguage'],
            createdAt: str(r.created_at),
            googleSub: optStr(r.google_sub),
            avatarUrl: optStr(r.avatar_url),
          };
          // password_hash shapes without scrypt$ are Google-only accounts.
          if (!user.passwordHash.startsWith('scrypt$')) user.hasPassword = false;
          store.users.set(user.id, user);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const u of store.users.values()) {
          snap.set(u.id, {
            keyValue: u.id,
            row: {
              id: u.id,
              email: u.email,
              password_hash: u.passwordHash,
              display_name: u.displayName,
              role: u.role,
              preferred_language: u.preferredLanguage,
              created_at: u.createdAt,
              google_sub: u.googleSub ?? null,
              avatar_url: u.avatarUrl ?? null,
            },
          });
        }
        return snap;
      },
    },
    {
      // Content snapshot (locations, cameras, AR records, sources). Written only when changed.
      table: 'app_content',
      conflict: 'kind,id',
      orderBy: 'kind.asc,id.asc',
      load: (rows, store) => {
        for (const r of rows) {
          const kind = str(r.kind);
          const id = str(r.id);
          const data = r.data as Record<string, unknown>;
          if (kind === 'location') store.locations.set(id, data as never);
          else if (kind === 'camera') store.cameras.set(id, data as never);
          else if (kind === 'ar_model') store.arModels.set(id, data as never);
          else if (kind === 'ar_experience') store.arExperiences.set(id, data as never);
          else if (kind === 'source') store.sources.set(id, data as never);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        const add = (kind: string, id: string, data: unknown) => {
          snap.set(`${kind}:${id}`, { row: { kind, id, data } });
        };
        for (const [id, s] of store.sources) add('source', id, s);
        for (const [id, l] of store.locations) add('location', id, l);
        for (const [id, c] of store.cameras) add('camera', id, c);
        for (const [id, m] of store.arModels) add('ar_model', id, m);
        for (const [id, e] of store.arExperiences) add('ar_experience', id, e);
        return snap;
      },
    },
    {
      table: 'app_sessions',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          const sess: StoredSession = {
            id: str(r.id),
            tokenHash: str(r.token_hash),
            userId: str(r.user_id),
            expiresAt: num(r.expires_at),
            lastUsedAt: num(r.last_used_at),
            userAgent: optStr(r.user_agent),
            ipHash: optStr(r.ip_hash),
          };
          // Skip sessions whose user no longer exists (cascade lag / manual edits).
          if (store.users.has(sess.userId)) store.sessions.set(sess.id, sess);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const s of store.sessions.values()) {
          snap.set(s.id, {
            keyValue: s.id,
            row: {
              id: s.id,
              token_hash: s.tokenHash,
              user_id: s.userId,
              expires_at: s.expiresAt,
              last_used_at: s.lastUsedAt,
              user_agent: s.userAgent,
              ip_hash: s.ipHash,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_reset_tokens',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const t: StoredResetToken = {
            id: str(r.id),
            userId: str(r.user_id),
            tokenHash: str(r.token_hash),
            expiresAt: num(r.expires_at),
            usedAt: optStr(r.used_at),
            createdAt: str(r.created_at),
          };
          store.resetTokens.set(t.id, t);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const t of store.resetTokens.values()) {
          snap.set(t.id, {
            keyValue: t.id,
            row: {
              id: t.id,
              user_id: t.userId,
              token_hash: t.tokenHash,
              expires_at: t.expiresAt,
              used_at: t.usedAt,
              created_at: t.createdAt,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_bookmarks',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          const b: StoredBookmark = {
            id: str(r.id),
            userId: str(r.user_id),
            locationId: str(r.location_id),
            createdAt: str(r.created_at),
          };
          if (store.users.has(b.userId)) store.bookmarks.push(b);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const b of store.bookmarks) {
          snap.set(b.id, {
            keyValue: b.id,
            row: { id: b.id, user_id: b.userId, location_id: b.locationId, created_at: b.createdAt },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_quest_progress',
      conflict: 'key',
      orderBy: 'key.asc',
      deleteColumn: 'key',
      load: (rows, store) => {
        for (const r of rows) {
          const p: StoredQuestProgress = {
            userId: str(r.user_id),
            questId: str(r.quest_id),
            status: str(r.status) as StoredQuestProgress['status'],
            completedSteps: Array.isArray(r.completed_steps) ? (r.completed_steps as number[]) : [],
            startedAt: str(r.started_at),
            completedAt: optStr(r.completed_at),
          };
          if (store.users.has(p.userId)) store.questProgress.set(str(r.key), p);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const [key, p] of store.questProgress) {
          snap.set(key, {
            keyValue: key,
            row: {
              key,
              user_id: p.userId,
              quest_id: p.questId,
              status: p.status,
              completed_steps: p.completedSteps,
              started_at: p.startedAt,
              completed_at: p.completedAt,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_quiz_results',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const q: StoredQuizResult = {
            id: str(r.id),
            quizId: str(r.quiz_id),
            userId: str(r.user_id),
            score: num(r.score),
            total: num(r.total),
            answers: Array.isArray(r.answers) ? (r.answers as number[]) : [],
            completedAt: str(r.completed_at),
          };
          store.quizResults.push(q);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const q of store.quizResults) {
          snap.set(q.id, {
            keyValue: q.id,
            row: {
              id: q.id,
              quiz_id: q.quizId,
              user_id: q.userId,
              score: q.score,
              total: q.total,
              answers: q.answers,
              completed_at: q.completedAt,
            },
          });
        }
        return snap;
      },
    },
    {
      // Composite primary key (user_id, achievement_id): deletions happen via ON DELETE CASCADE.
      table: 'app_user_achievements',
      conflict: 'user_id,achievement_id',
      orderBy: 'user_id.asc,achievement_id.asc',
      load: (rows, store) => {
        for (const r of rows) {
          const userId = str(r.user_id);
          if (!store.users.has(userId)) continue;
          store.userAchievements.push({
            userId,
            achievementId: str(r.achievement_id),
            earnedAt: str(r.earned_at),
          });
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const a of store.userAchievements) {
          snap.set(`${a.userId}:${a.achievementId}`, {
            row: { user_id: a.userId, achievement_id: a.achievementId, earned_at: a.earnedAt },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_submissions',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          const s: StoredSubmission = {
            id: str(r.id),
            userId: str(r.user_id),
            locationId: optStr(r.location_id),
            type: str(r.type) as StoredSubmission['type'],
            title: str(r.title),
            description: str(r.description),
            sourceUrl: optStr(r.source_url),
            sourceName: optStr(r.source_name),
            rightsConfirmed: Boolean(r.rights_confirmed),
            status: str(r.status) as StoredSubmission['status'],
            reviewerId: optStr(r.reviewer_id),
            reviewNotes: optStr(r.review_notes),
            promotedTo: optStr(r.promoted_to),
            createdAt: str(r.created_at),
            reviewedAt: optStr(r.reviewed_at),
          };
          store.submissions.set(s.id, s);
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const s of store.submissions.values()) {
          snap.set(s.id, {
            keyValue: s.id,
            row: {
              id: s.id,
              user_id: s.userId,
              location_id: s.locationId,
              type: s.type,
              title: s.title,
              description: s.description,
              source_url: s.sourceUrl,
              source_name: s.sourceName,
              rights_confirmed: s.rightsConfirmed,
              status: s.status,
              reviewer_id: s.reviewerId,
              review_notes: s.reviewNotes,
              promoted_to: s.promotedTo,
              created_at: s.createdAt,
              reviewed_at: s.reviewedAt,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_notifications',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        const loaded: StoredNotification[] = [];
        for (const r of rows) {
          if (!store.users.has(str(r.user_id))) continue;
          loaded.push({
            id: str(r.id),
            userId: str(r.user_id),
            type: str(r.type),
            title: str(r.title),
            body: str(r.body),
            readAt: optStr(r.read_at),
            createdAt: str(r.created_at),
          });
        }
        // Newest first, matching the in-memory unshift() behaviour.
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        store.notifications.push(...loaded);
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const n of store.notifications) {
          snap.set(n.id, {
            keyValue: n.id,
            row: {
              id: n.id,
              user_id: n.userId,
              type: n.type,
              title: n.title,
              body: n.body,
              read_at: n.readAt,
              created_at: n.createdAt,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_user_states',
      conflict: 'user_id',
      orderBy: 'user_id.asc',
      deleteColumn: 'user_id',
      load: (rows, store) => {
        for (const r of rows) {
          const userId = str(r.user_id);
          if (!store.users.has(userId)) continue;
          store.appStates.set(userId, {
            userId,
            visitedSlugs: Array.isArray(r.visited_slugs) ? (r.visited_slugs as string[]) : [],
            completedSteps: Array.isArray(r.completed_steps) ? (r.completed_steps as string[]) : [],
            quizScores: (r.quiz_scores && typeof r.quiz_scores === 'object' ? r.quiz_scores : {}) as Record<string, number>,
            savedNewsIds: Array.isArray(r.saved_news_ids) ? (r.saved_news_ids as string[]) : [],
            submissions: Array.isArray(r.submissions) ? (r.submissions as StoredAppState['submissions']) : [],
            updatedAt: str(r.updated_at),
          });
        }
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const [userId, s] of store.appStates) {
          snap.set(userId, {
            keyValue: userId,
            row: {
              user_id: userId,
              visited_slugs: s.visitedSlugs,
              completed_steps: s.completedSteps,
              quiz_scores: s.quizScores,
              saved_news_ids: s.savedNewsIds,
              submissions: s.submissions,
              updated_at: s.updatedAt,
            },
          });
        }
        return snap;
      },
    },
    {
      table: 'app_audit_logs',
      conflict: 'id',
      orderBy: 'id.asc',
      deleteColumn: 'id',
      load: (rows, store) => {
        const loaded: StoredAuditLog[] = rows.map((r) => ({
          id: str(r.id),
          actorId: optStr(r.actor_id),
          actorEmail: optStr(r.actor_email),
          action: str(r.action),
          entityType: str(r.entity_type),
          entityId: str(r.entity_id),
          metadata: (r.metadata && typeof r.metadata === 'object' ? r.metadata : {}) as Record<string, unknown>,
          ipHash: optStr(r.ip_hash),
          createdAt: str(r.created_at),
        }));
        // Newest first, matching writeAudit()'s unshift().
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        store.auditLogs.push(...loaded);
      },
      snapshot: (store) => {
        const snap: Snapshot = new Map();
        for (const l of store.auditLogs) {
          snap.set(l.id, {
            keyValue: l.id,
            row: {
              id: l.id,
              actor_id: l.actorId,
              actor_email: l.actorEmail,
              action: l.action,
              entity_type: l.entityType,
              entity_id: l.entityId,
              metadata: l.metadata,
              ip_hash: l.ipHash,
              created_at: l.createdAt,
            },
          });
        }
        return snap;
      },
    },
  ];
}

export class SupabasePersistence {
  private readonly store: AppStore;
  private readonly client: SupabaseRestClient;
  private readonly collections: Collection[];
  private shadow = new Map<string, Map<string, string>>();
  private syncing = false;
  private pending = false;
  private timer: NodeJS.Timeout | null = null;
  private interval: NodeJS.Timeout | null = null;
  private loaded = false;
  public lastError: string | null = null;
  public syncCount = 0;

  constructor(store: AppStore, client: SupabaseRestClient) {
    this.store = store;
    this.client = client;
    this.collections = buildCollections();
  }

  /** Load every persisted collection into the store and take the diff baseline. */
  async load(): Promise<void> {
    for (const col of this.collections) {
      const rows = await this.client.selectAll<Row>(col.table, col.orderBy);
      col.load(rows, this.store);
    }
    this.takeBaseline();
    this.loaded = true;
  }

  private takeBaseline(): void {
    this.shadow = new Map();
    for (const col of this.collections) {
      this.shadow.set(col.table, toRowMap(col.snapshot(this.store)));
    }
  }

  /** Start background safety sync. */
  start(intervalMs = 30_000): void {
    if (this.interval) return;
    this.interval = setInterval(() => {
      this.schedule();
    }, intervalMs);
    this.interval.unref?.();
  }

  stop(): void {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Debounced sync request; safe to call on every mutating request. */
  schedule(delayMs = 150): void {
    if (!this.loaded || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.sync();
    }, delayMs);
    this.timer.unref?.();
  }

  /** Run the diff-sync now; awaits completion (used by tests and graceful shutdown). */
  async sync(): Promise<void> {
    if (!this.loaded) return;
    if (this.syncing) {
      this.pending = true;
      return;
    }
    this.syncing = true;
    try {
      do {
        this.pending = false;
        for (const col of this.collections) {
          const current = col.snapshot(this.store);
          const currentRows = toRowMap(current);
          const shadow = this.shadow.get(col.table) ?? new Map<string, string>();

          const upserts: Row[] = [];
          for (const [k, json] of currentRows) {
            if (shadow.get(k) !== json) upserts.push(current.get(k)!.row);
          }
          const deletes: string[] = [];
          if (col.deleteColumn) {
            const colName = col.deleteColumn;
            for (const [k, json] of shadow) {
              if (currentRows.has(k)) continue;
              // Delete by the row's actual column value (e.g. quest-progress map key != "key" column is equal, but be safe).
              const prevRow = JSON.parse(json) as Row;
              const val = prevRow[colName];
              deletes.push(typeof val === 'string' ? val : k);
            }
          }
          if (upserts.length === 0 && deletes.length === 0) continue;

          // Order matters for FK integrity: upsert parents before children, delete children before parents.
          if (upserts.length > 0) {
            await this.client.upsert(col.table, upserts, col.conflict);
          }
          if (deletes.length > 0 && col.deleteColumn) {
            await this.client.deleteIn(col.table, col.deleteColumn, deletes);
          }
          // Only update the shadow after the remote write succeeded, so failures retry next time.
          this.shadow.set(col.table, currentRows);
          this.syncCount += 1;
        }
      } while (this.pending);
      this.lastError = null;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'unknown persistence error';
      console.error('[HeritageAR] Supabase sync failed (will retry):', this.lastError);
    } finally {
      this.syncing = false;
    }
  }

  /**
   * Flush any pending debounced change immediately and wait for it. Also waits for an
   * already-running sync to finish so no write is abandoned when a process (or a serverless
   * function invocation) is frozen right after the response.
   */
  async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    for (let i = 0; i < 250 && this.syncing; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await this.sync();
    for (let i = 0; i < 250 && this.syncing; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  }
}

export async function initPersistence(
  store: AppStore,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SupabasePersistence | null> {
  const config: SupabaseConfig | null = supabaseConfigFromEnv(env);
  if (!config) return null;
  const persistence = new SupabasePersistence(store, new SupabaseRestClient(config));
  await persistence.load();
  persistence.start();
  return persistence;
}
