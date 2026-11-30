"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { BookmarkCheck, BookmarkPlus, Edit3, FolderOpen } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";
import { getPkmVaultForUser } from "@/lib/pkm-vault";

export interface ArticleWorkspaceActionsProps {
  articleId: string;
  slug: string;
  title: string;
}

export function ArticleWorkspaceActions({ articleId }: ArticleWorkspaceActionsProps) {
  const { user, isAuthenticated, hasRole } = useAuth();
  const canEdit = isAuthenticated && hasRole("Host", "Presenter");
  const vault = useMemo(() => getPkmVaultForUser(user?.id), [user?.id]);

  const [savedInIndexedDb, setSavedInIndexedDb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSavedInIndexedDb(false);
    void vault
      .getNoteById(articleId)
      .then((found) => {
        if (active && found) {
          setSavedInIndexedDb(true);
        }
      })
      .catch(() => {
        /* ignore IndexedDB unavailable during SSR/private mode */
      });

    return () => {
      active = false;
    };
  }, [articleId, vault]);

  async function handleSaveToWorkspace() {
    setSaving(true);
    setErrorMessage(null);

    try {
      const bundle = await webApiClient.articles.getBundle(articleId);
      await vault.saveArticleBundle(bundle);
      setSavedInIndexedDb(true);
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError
          ? err.message
          : "Không thể tải bài viết vào Workspace ngoại tuyến."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleSaveToWorkspace()}
          disabled={saving}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            savedInIndexedDb
              ? "border border-emerald-300/70 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
              : "bg-[var(--accent-primary)] text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
          } disabled:opacity-60`}
        >
          {savedInIndexedDb ? (
            <BookmarkCheck className="h-3.5 w-3.5" />
          ) : (
            <BookmarkPlus className="h-3.5 w-3.5" />
          )}
          <span>{saving ? "Đang lưu..." : savedInIndexedDb ? "Đã lưu ngoại tuyến" : "Lưu vào Workspace"}</span>
        </button>

        {savedInIndexedDb ? (
          <Link
            href={`/workspace?noteId=${encodeURIComponent(articleId)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>Mở Workspace</span>
          </Link>
        ) : null}

        {canEdit ? (
          <Link
            href={`/studio/articles/${encodeURIComponent(articleId)}/edit`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            <span>Chỉnh sửa</span>
          </Link>
        ) : null}
      </div>

      {errorMessage ? (
        <p className="text-xs text-rose-600 dark:text-rose-400">{errorMessage}</p>
      ) : null}
    </div>
  );
}
