"use client";

import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { webApiClient } from "@/lib/client-api";

interface ArticleLikeButtonProps {
  articleId: string;
  initialLikeCount?: number;
  compact?: boolean;
}

function getStorageKey(username?: string | null): string {
  const scope = username?.trim().toLowerCase() || "guest";
  return `ecosystem:liked-articles:${scope}`;
}

function readLikedSet(storageKey: string): Set<string> {
  if (typeof window === "undefined") {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeLikedSet(storageKey: string, ids: Set<string>): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota errors
  }
}

export function ArticleLikeButton({
  articleId,
  initialLikeCount = 0,
  compact = false
}: ArticleLikeButtonProps) {
  const { user } = useAuth();
  const storageKey = getStorageKey(user?.username);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    setLiked(readLikedSet(storageKey).has(articleId));
  }, [articleId, storageKey]);

  useEffect(() => {
    setLikeCount(initialLikeCount);
  }, [initialLikeCount]);

  async function handleToggleLike() {
    if (pending) {
      return;
    }

    const nextLiked = !liked;
    const prevCount = likeCount;
    const optimisticCount = nextLiked ? prevCount + 1 : Math.max(0, prevCount - 1);

    setLiked(nextLiked);
    setLikeCount(optimisticCount);
    setPending(true);

    const likedSet = readLikedSet(storageKey);
    if (nextLiked) {
      likedSet.add(articleId);
    } else {
      likedSet.delete(articleId);
    }
    writeLikedSet(storageKey, likedSet);

    try {
      const response = await webApiClient.articles.toggleLike(articleId, nextLiked);
      setLikeCount(response.likeCount);
      setLiked(response.liked);
    } catch {
      setLiked(!nextLiked);
      setLikeCount(prevCount);
      const revertedSet = readLikedSet(storageKey);
      if (!nextLiked) {
        revertedSet.add(articleId);
      } else {
        revertedSet.delete(articleId);
      }
      writeLikedSet(storageKey, revertedSet);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleToggleLike()}
      disabled={pending}
      aria-pressed={liked}
      data-testid="article-like-button"
      title={liked ? "Bỏ thích bài viết" : "Thích bài viết"}
      className={`inline-flex items-center gap-1.5 rounded-lg border transition-colors ${
        compact ? "px-2 py-1 text-xs" : "min-h-8 px-3 py-1 text-xs font-medium"
      } ${
        liked
          ? "border-rose-300 bg-rose-50 text-rose-600 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-400"
          : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-rose-300 hover:text-rose-600 dark:hover:border-rose-800 dark:hover:text-rose-400"
      }`}
    >
      <Heart className={`h-3.5 w-3.5 ${liked ? "fill-current" : ""}`} />
      <span className="font-mono tabular-nums">{likeCount}</span>
      {!compact ? <span>Thích</span> : null}
    </button>
  );
}
