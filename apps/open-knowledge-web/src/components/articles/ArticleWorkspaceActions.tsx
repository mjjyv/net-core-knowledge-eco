"use client";

import { EcosystemApiError } from "@ecosystem/contracts";
import { BookmarkCheck, BookmarkPlus, Download, Edit3, FolderOpen } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";
import { pkmVault } from "@/lib/pkm-vault";

export interface ArticleWorkspaceActionsProps {
  articleId: string;
  slug: string;
  title: string;
  exportZipHref: string;
}

export function ArticleWorkspaceActions({
  articleId,
  exportZipHref
}: ArticleWorkspaceActionsProps) {
  const { isAuthenticated, hasRole } = useAuth();
  const canEdit = isAuthenticated && hasRole("Host", "Presenter");

  const [savedInIndexedDb, setSavedInIndexedDb] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void pkmVault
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
  }, [articleId]);

  async function handleSaveToWorkspace() {
    setSaving(true);
    setErrorMessage(null);

    try {
      const bundle = await webApiClient.articles.getBundle(articleId);
      await pkmVault.saveArticleBundle(bundle);
      setSavedInIndexedDb(true);
    } catch (err) {
      setErrorMessage(
        err instanceof EcosystemApiError
          ? err.message
          : "Không thể tải gói ecosystem://bundle vào IndexedDB Workspace."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleSaveToWorkspace()}
          disabled={saving}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
            savedInIndexedDb
              ? "border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
              : "bg-indigo-600 text-white hover:bg-indigo-700"
          } disabled:opacity-60`}
        >
          {savedInIndexedDb ? (
            <BookmarkCheck className="h-3.5 w-3.5" />
          ) : (
            <BookmarkPlus className="h-3.5 w-3.5" />
          )}
          {saving ? "Đang lưu..." : savedInIndexedDb ? "Đã lưu vào Workspace" : "Lưu vào Workspace"}
        </button>

        {savedInIndexedDb ? (
          <Link
            href={`/workspace?noteId=${encodeURIComponent(articleId)}`}
            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
          >
            <FolderOpen className="h-3.5 w-3.5" />
            Mở Workspace
          </Link>
        ) : null}

        <a
          href={exportZipHref}
          download
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
        >
          <Download className="h-3.5 w-3.5" />
          Tải gói ZIP (.zip)
        </a>

        {canEdit ? (
          <Link
            href={`/studio/articles/${articleId}/edit`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Chỉnh sửa
          </Link>
        ) : null}
      </div>

      {errorMessage ? <span className="text-[11px] text-rose-600">{errorMessage}</span> : null}
    </div>
  );
}
