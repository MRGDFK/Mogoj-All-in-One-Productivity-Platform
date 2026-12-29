import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import Storage from "expo-sqlite/kv-store";
import * as Crypto from "expo-crypto";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CreateInboxItemInput, InboxItem, ProcessInboxItemInput, Project, Task } from "@mogoj/shared";
import { useSession } from "./session";
import { ApiRequestError } from "./apiClient";
import { clearOfflineCache, withOfflineCache } from "./cache";
import { LOCAL_OWNER_KEY, localDataAction } from "./localOwner";
import { remindOfCapture } from "./notifications";
import {
  addTaskPatch,
  applyRebases,
  CREATE_PATH,
  discardOp,
  newCreateOp,
  newDeleteOp,
  newProjectPatchOp,
  type Entity,
  flushQueue,
  mergeInbox,
  newCaptureOp,
  newProcessOp,
  newTaskPatchOp,
  rebaseOp,
  type ItemRef,
  type Op,
  type ProjectPatch,
  type TaskPatch,
} from "./outbox";

const OUTBOX_KEY = "mogoj.outbox";
/** Lists the queue can change; refetched after it sends something. */
const SYNCED_LISTS = ["inbox", "tasks", "projects", "dashboard", "areas", "resources", "archive"];

interface Outbox {
  queue: Op[];
  /** Device has a network connection (NetInfo); false shows the offline marker. */
  online: boolean;
  /** `askToNotify`: may show the notification prompt when the capture has a reminder. */
  capture(item: CreateInboxItemInput, askToNotify: boolean): void;
  process(ref: ItemRef, title: string, input: ProcessInboxItemInput): void;
  /** Queue a new task/project/resource from a create form (input from buildCreate). */
  create(entity: Entity, input: Record<string, unknown>): void;
  /** `task` is the server version (its updatedAt is the version the edit is based on). */
  editTask(task: Task, patch: TaskPatch): void;
  editProject(project: Pick<Project, "id" | "name">, patch: ProjectPatch): void;
  /** Deletes a task (with its subtasks) or a project (with its tasks and resources). Ask first: there is no undo. */
  remove(entity: "task" | "project", target: { id: string; title: string }): void;
  /** Conflict → "keep mine": re-send the failed edit on top of the server's current version. */
  keepMine(id: string, serverUpdatedAt: string): void;
  retry(id: string): void;
  discard(id: string): void;
  flush(): Promise<void>;
  /** Drops queued work and cached lists (sign-out). */
  clear(): Promise<void>;
}

const OutboxContext = createContext<Outbox | null>(null);

export function OutboxProvider({ children }: { children: ReactNode }) {
  const { api, status, user } = useSession();
  const userId = user?.id;
  const queryClient = useQueryClient();
  const [queue, setQueue] = useState<Op[]>([]);
  const [online, setOnline] = useState(true);
  const queueRef = useRef<Op[]>([]);
  const loaded = useRef(false);
  // True once the signed-in account has been matched against the owner of the on-device data.
  const ownerChecked = useRef(false);
  const flushing = useRef<Promise<void> | null>(null);
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Synchronous in-memory update, persisted in order.
  const update = useCallback((fn: (q: Op[]) => Op[]) => {
    const next = fn(queueRef.current);
    queueRef.current = next;
    setQueue(next);
    writes.current = writes.current.then(() => Storage.setItem(OUTBOX_KEY, JSON.stringify(next)));
  }, []);

  const send = useCallback(
    async (op: Op): Promise<string | { id: string; updatedAt: string } | void> => {
      if (op.kind === "capture") return (await api.request<InboxItem>("POST", "/inbox", op.input)).id;
      if (op.kind === "create") {
        const made = await api.request<{ id: string; updatedAt: string }>("POST", CREATE_PATH[op.entity], op.input);
        return op.entity === "task" ? { id: made.id, updatedAt: made.updatedAt } : undefined;
      }
      if (op.kind === "projectPatch") {
        await api.request("PATCH", `/projects/${op.projectId}`, op.patch);
        return;
      }
      if (op.kind === "delete") {
        await api.request("DELETE", `/${op.entity}s/${op.targetId}`).catch((err: unknown) => {
          // Already gone, here or on the web: that's what was asked for
          if (!(err instanceof ApiRequestError && err.status === 404)) throw err;
        });
        return;
      }
      if (op.kind === "taskPatch") {
        const body = { ...op.patch, ifUpdatedAt: op.baseUpdatedAt };
        return (await api.request<Task>("PATCH", `/tasks/${op.taskId}`, body)).updatedAt;
      }
      let itemId = op.ref.itemId;
      if (!itemId) {
        // The capture synced in an earlier flush: find its server id by clientId.
        const all = await api.request<InboxItem[]>("GET", "/inbox");
        itemId = all.find((i) => i.clientId === op.ref.clientId)?.id;
        if (!itemId) throw new ApiRequestError(404, "This capture isn't on the server");
      }
      await api.request("POST", `/inbox/${itemId}/process`, op.input);
    },
    [api],
  );

  const flush = useCallback((): Promise<void> => {
    if (!loaded.current || status !== "signedIn" || !ownerChecked.current) return Promise.resolve();
    flushing.current ??= (async () => {
      const snapshot = queueRef.current;
      const result = await flushQueue(snapshot, send, Date.now());
      // Refetch first so a synced row never blinks out between leaving the queue and the list updating.
      // A conflicted edit also refetches, so "keep mine / use theirs" sees the latest server version.
      const conflicted = result.queue.some((o) => o.kind === "taskPatch" && o.failed);
      if (result.sent.length || conflicted) {
        await Promise.all(SYNCED_LISTS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      }
      // Merge into the live queue: ops added or discarded during the flush are kept as they are.
      const inSnapshot = new Set(snapshot.map((o) => o.id));
      const updated = new Map(result.queue.map((o) => [o.id, o]));
      update((current) =>
        applyRebases(
          current.filter((o) => !inSnapshot.has(o.id) || updated.has(o.id)).map((o) => updated.get(o.id) ?? o),
          result.rebases,
        ),
      );
      scheduleRetry();
    })().finally(() => {
      flushing.current = null;
    });
    return flushing.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send, status, queryClient, update]);

  // Wake up when the earliest backed-off op is due.
  function scheduleRetry() {
    if (timer.current) clearTimeout(timer.current);
    const due = queueRef.current.filter((o) => !o.failed).map((o) => o.nextAttemptAt);
    if (!due.length) return;
    timer.current = setTimeout(() => void flush(), Math.max(0, Math.min(...due) - Date.now()));
  }

  useEffect(() => {
    Storage.getItem(OUTBOX_KEY).then((raw) => {
      const saved = raw ? (JSON.parse(raw) as Op[]) : [];
      // Queues saved by Milestone 2 have no `kind` on captures.
      const migrated = saved.map((o) => ({ ...o, kind: o.kind ?? "capture" }) as Op);
      queueRef.current = migrated;
      setQueue(migrated);
      loaded.current = true;
      void flush();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The queue and caches belong to whoever filled them. After a session expires, a different account
  // signing in on this device must not send the old queue under its own token or see the old lists.
  useEffect(() => {
    ownerChecked.current = false;
    if (status !== "signedIn") return;
    // A restored session can be signed in before /auth/me answers (offline): same tokens, same account.
    if (!userId) {
      ownerChecked.current = true;
      void flush();
      return;
    }
    let cancelled = false;
    void (async () => {
      const action = localDataAction(await Storage.getItem(LOCAL_OWNER_KEY), userId);
      if (action === "reset") {
        update(() => []);
        await writes.current;
        await clearOfflineCache();
        queryClient.clear();
      }
      if (action !== "keep") await Storage.setItem(LOCAL_OWNER_KEY, userId);
      if (cancelled) return;
      ownerChecked.current = true;
      void flush();
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, userId]);

  useEffect(() => {
    const net = NetInfo.addEventListener((s) => {
      setOnline(s.isConnected !== false); // null = not known yet: don't claim offline
      if (s.isConnected) void flush();
    });
    const app = AppState.addEventListener("change", (s) => {
      if (s !== "active") return;
      void flush();
      // Pick up what was added meanwhile on the web or in the floating capture box, reminders included.
      void queryClient.invalidateQueries({ queryKey: ["inbox"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    });
    return () => {
      net();
      app.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [status, flush, queryClient]);

  const value: Outbox = {
    queue,
    online,
    capture(item, askToNotify) {
      const op = newCaptureOp(item, Crypto.randomUUID(), Date.now());
      update((q) => [...q, op]);
      void remindOfCapture(op.input, askToNotify);
      void flush();
    },
    process(ref, title, input) {
      const op = newProcessOp(ref, title, input, Crypto.randomUUID(), Date.now());
      update((q) => [...q, op]);
      void flush();
    },
    create(entity, input) {
      update((q) => [...q, newCreateOp(entity, input, Crypto.randomUUID(), Date.now())]);
      void flush();
    },
    editTask(task, patch) {
      const op = newTaskPatchOp(task, patch, Crypto.randomUUID(), Date.now());
      update((q) => addTaskPatch(q, op, flushing.current !== null));
      void flush();
    },
    editProject(project, patch) {
      const op = newProjectPatchOp(project, patch, Crypto.randomUUID(), Date.now());
      update((q) => [...q, op]);
      void flush();
    },
    remove(entity, target) {
      const op = newDeleteOp(entity, target, Crypto.randomUUID(), Date.now());
      update((q) => [...q, op]);
      void flush();
    },
    keepMine(id, serverUpdatedAt) {
      update((q) => rebaseOp(q, id, serverUpdatedAt, Date.now()));
      void flush();
    },
    retry(id) {
      update((q) =>
        q.map((o) => (o.id === id ? { ...o, failed: undefined, error: undefined, attempts: 0, nextAttemptAt: Date.now() } : o)),
      );
      void flush();
    },
    discard(id) {
      update((q) => discardOp(q, id));
    },
    flush,
    async clear() {
      update(() => []);
      await writes.current;
      await clearOfflineCache();
    },
  };

  return <OutboxContext.Provider value={value}>{children}</OutboxContext.Provider>;
}

/**
 * The inbox as the phone shows it: unprocessed server items plus unsynced captures, minus items
 * processed offline. One cached query shared by the Inbox tab and the tab-bar badge.
 */
export function useInboxRows() {
  const { api, status } = useSession();
  const { queue } = useOutbox();
  const query = useQuery({
    queryKey: ["inbox", "captured"],
    enabled: status === "signedIn",
    // Offline: show the last list we saw.
    queryFn: () => withOfflineCache("mogoj.inboxCache", () => api.request<InboxItem[]>("GET", "/inbox?status=captured")),
  });
  return { query, rows: mergeInbox(query.data ?? [], queue) };
}

export function useOutbox(): Outbox {
  const o = useContext(OutboxContext);
  if (!o) throw new Error("useOutbox must be used inside OutboxProvider");
  return o;
}
