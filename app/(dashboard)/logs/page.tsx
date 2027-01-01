"use client";

/**
 * DM Logs Page
 *
 * Filterable, paginated table of DM logs.
 */

import { useI18n } from "@/lib/i18n/provider";
import { useEffect, useState, useCallback } from "react";
import AccountSelect, { type AccountOption } from "@/components/account-select";
import StatusBadge from "@/components/status-badge";

interface DmLog {
  id: string;
  commenterId: string;
  commenterName: string | null;
  commentText: string;
  status: string;
  errorMessage: string | null;
  publicReplyText: string | null;
  createdAt: string;
  automation: { name: string; keywords: string[] };
  instagramAccount: { username: string };
}

interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

const STATUS_FILTERS = [
  "ALL",
  "SENT",
  "FAILED",
  "PENDING",
  "SKIPPED_RATE_LIMIT",
  "SKIPPED_PLAN_LIMIT",
  "SKIPPED_DEDUP",
  "SIMULATED",
];

export default function LogsPage() {
  const { t, label, locale } = useI18n();
  const [logs, setLogs] = useState<DmLog[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState("all");
  const [page, setPage] = useState(1);
  const [retryId, setRetryId] = useState<string | null>(null);
  const [retryBusy, setRetryBusy] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (selectedAccountId !== "all") {
        params.set("instagramAccountId", selectedAccountId);
      }

      const res = await fetch(`/api/logs?${params}`);
      const data = await res.json();
      if (data.success) {
        setLogs(data.data.logs);
        setPagination(data.data.pagination);
      }
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, selectedAccountId]);

  useEffect(() => {
    fetch("/api/dashboard/stats")
      .then((res) => res.json())
      .then((payload) => {
        if (payload.success) setAccounts(payload.data.instagramAccounts ?? []);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchLogs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchLogs]);

  function handleFilterChange(status: string) {
    setLoading(true);
    setStatusFilter(status);
    setPage(1);
  }

  function handleAccountChange(accountId: string) {
    setLoading(true);
    setSelectedAccountId(accountId);
    setPage(1);
  }

  async function confirmRetry() {
    if (!retryId) return;
    setRetryBusy(true);
    setRetryError(null);
    try {
      const response = await fetch("/api/logs/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: retryId, confirm: true }),
      });
      const payload = await response.json();
      if (!payload.success) {
        setRetryError(payload.error ?? "Wiederholung fehlgeschlagen");
        return;
      }
      setRetryId(null);
      await fetchLogs();
    } catch {
      setRetryError("Wiederholung fehlgeschlagen");
    } finally {
      setRetryBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              onClick={() => handleFilterChange(status)}
              className={`
                px-3 py-1.5 rounded-lg text-xs font-medium transition-all
                ${
                  statusFilter === status
                    ? "bg-accent/15 text-accent border border-accent/20"
                    : "bg-surface text-muted border border-border hover:border-border-hover hover:text-foreground"
                }
              `}
            >
              {label(status)}
            </button>
          ))}
        </div>
        {accounts.length > 1 && (
          <AccountSelect
            accounts={accounts}
            value={selectedAccountId}
            onChange={handleAccountChange}
          />
        )}
      </div>

      {retryId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-4">
          <div role="dialog" aria-modal="true" aria-labelledby="retry-title" className="w-full max-w-md space-y-4 rounded border border-[#D4AF37] bg-[#1A1A1A] p-5 text-white">
            <h2 id="retry-title" className="text-base font-semibold">Erneut senden?</h2>
            <p className="text-sm">
              Die fehlgeschlagene Nachricht wird einmal wiederholt. Simulation, Not-Aus und Follow-Prüfung gelten weiter. Es wird nichts automatisch gesendet.
            </p>
            {retryError && <p className="text-sm text-error">{retryError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={retryBusy}
                onClick={() => void confirmRetry()}
                className="bg-[#D4AF37] px-3 py-2 text-sm font-semibold text-[#1A1A1A] disabled:opacity-60"
              >
                Erneut senden
              </button>
              <button type="button" onClick={() => setRetryId(null)} className="border border-white/30 px-3 py-2 text-sm">
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile cards: the table does not fit a 375px screen. */}
      <div className="space-y-3 md:hidden">
        {loading && <p className="text-sm text-muted">{t("Loading…")}</p>}
        {!loading && logs.length === 0 && <p className="text-sm text-muted">{t("No logs found")}</p>}
        {!loading && logs.map((log) => (
          <article key={log.id} className="panel space-y-2 rounded p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">@{log.commenterName ?? log.commenterId.slice(0, 8)}</p>
              <StatusBadge status={log.status} />
            </div>
            <p className="break-words text-sm text-muted">{log.commentText}</p>
            <p className="text-xs text-muted">{log.automation.name} · @{log.instagramAccount.username}</p>
            {log.errorMessage && <p className="break-words text-xs text-muted">{log.errorMessage}</p>}
            <p className="text-xs text-muted">
              {new Date(log.createdAt).toLocaleString(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
            {log.status === "FAILED" && (
              <button
                type="button"
                onClick={() => { setRetryError(null); setRetryId(log.id); }}
                className="rounded border border-[#D4AF37] px-3 py-2 text-sm text-[#D4AF37]"
              >
                Erneut senden
              </button>
            )}
          </article>
        ))}
      </div>

      {/* Table */}
      <div className="panel hidden rounded overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Commenter")}</th>
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Comment")}</th>
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Campaign")}</th>
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Account")}</th>
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Status")}</th>
                <th className="px-4 py-4 text-xs font-semibold text-muted uppercase tracking-wider sm:px-6">{t("Time")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && (
                <>
                  {[...Array(5)].map((_, i) => (
                    <tr key={i}>
                      <td colSpan={6} className="px-4 py-4 sm:px-6">
                        <div className="h-4 bg-surface-hover rounded" />
                      </td>
                    </tr>
                  ))}
                </>
              )}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-muted sm:px-6">
                    {t("No logs found")}
                  </td>
                </tr>
              )}
              {!loading &&
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="px-4 py-4 sm:px-6">
                      <span className="font-medium text-foreground">
                        @{log.commenterName ?? log.commenterId.slice(0, 8)}
                      </span>
                    </td>
                    <td className="px-4 py-4 max-w-[200px] sm:px-6">
                      <span className="text-muted truncate block">{log.commentText}</span>
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <span className="text-muted">{log.automation.name}</span>
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <span className="text-muted">@{log.instagramAccount.username}</span>
                    </td>
                    <td className="px-4 py-4 sm:px-6">
                      <StatusBadge status={log.status} />
                      {log.publicReplyText && (
                        <span className="mt-1 block max-w-xs text-xs text-[#D4AF37]">
                          {log.status === "SIMULATED" ? "Öffentlich simuliert: " : "Öffentlich: "}
                          {log.publicReplyText}
                        </span>
                      )}
                      {log.errorMessage && (
                        <span className="mt-1 block max-w-xs whitespace-pre-wrap text-xs text-muted">
                          {log.errorMessage}
                        </span>
                      )}
                      {log.status === "FAILED" && (
                        <button
                          type="button"
                          onClick={() => { setRetryError(null); setRetryId(log.id); }}
                          className="mt-2 inline-block whitespace-nowrap rounded border border-[#D4AF37] px-3 py-1.5 text-xs text-[#D4AF37]"
                        >
                          Erneut senden
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-4 text-muted whitespace-nowrap sm:px-6">
                      {new Date(log.createdAt).toLocaleString(locale, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 border-t border-border sm:px-6">
            <p className="text-xs text-muted">
              {t("Showing {start}–{end} of {total}", {
                start: (pagination.page - 1) * pagination.limit + 1,
                end: Math.min(pagination.page * pagination.limit, pagination.total),
                total: pagination.total,
              })}
            </p>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => {
                  setLoading(true);
                  setPage(page - 1);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-muted border border-border hover:text-foreground hover:border-border-hover transition-all disabled:opacity-30 disabled:pointer-events-none"
              >
                {t("Previous")}
              </button>
              <span className="text-xs text-muted px-2">
                {page} / {pagination.totalPages}
              </span>
              <button
                disabled={page >= pagination.totalPages}
                onClick={() => {
                  setLoading(true);
                  setPage(page + 1);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-muted border border-border hover:text-foreground hover:border-border-hover transition-all disabled:opacity-30 disabled:pointer-events-none"
              >
                {t("Next")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
