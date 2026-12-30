import client, { ApiError } from "./client";
import { unwrap } from "./auth";
import { upload as blobUpload } from "@vercel/blob/client";
import type {
  CommunityMediaType,
  CommunityPost,
  CommunityUploadResponse,
  CreateCommunityPostPayload,
} from "../types";

export async function fetchCommunityPosts(params: {
  eventId?: string;
  mediaType?: CommunityMediaType;
} = {}): Promise<CommunityPost[]> {
  const res = await client.get("/community", { params });
  return unwrap<CommunityPost[]>(res);
}

export async function createCommunityPost(
  payload: CreateCommunityPostPayload,
): Promise<CommunityPost> {
  const res = await client.post("/community", payload);
  return unwrap<CommunityPost>(res);
}

export async function deleteCommunityPost(id: string): Promise<{ id: string }> {
  const res = await client.delete(`/community/${id}`);
  return unwrap<{ id: string }>(res);
}

function storedAuth(): { token: string | null; refreshToken: string | null } {
  try {
    const raw = localStorage.getItem("event_platform_auth");
    const parsed = raw ? JSON.parse(raw) : null;
    return {
      token: parsed?.token ?? null,
      refreshToken: parsed?.refreshToken ?? null,
    };
  } catch {
    return { token: null, refreshToken: null };
  }
}

function persistTokens(accessToken: string, refreshToken: string): void {
  try {
    const raw = localStorage.getItem("event_platform_auth");
    const parsed = raw ? JSON.parse(raw) : {};
    localStorage.setItem(
      "event_platform_auth",
      JSON.stringify({ ...parsed, token: accessToken, refreshToken }),
    );
    window.dispatchEvent(new Event("wt-auth-updated"));
  } catch {
    // storage unavailable — retry will just fail again with a clear message
  }
}

async function refreshSession(): Promise<string | null> {
  const { refreshToken } = storedAuth();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${window.location.origin}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      data: { accessToken: string; refreshToken: string };
    };
    persistTokens(data.data.accessToken, data.data.refreshToken);
    return data.data.accessToken;
  } catch {
    return null;
  }
}

async function tryBlobUpload(
  file: File,
  token: string | null,
): Promise<{ url: string }> {
  const blob = await blobUpload(file.name, file, {
    access: "public",
    handleUploadUrl: `${window.location.origin}/api/community/upload`,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  return { url: blob.url };
}

/**
 * Uploads a photo/video. Prefers direct-to-Vercel-Blob streaming (bypasses
 * the serverless 4.5MB body limit). On an expired session, refreshes once
 * and retries. Only falls back to multipart when the blob route doesn't
 * exist at all (local dev); otherwise surfaces clear errors.
 */
export async function uploadCommunityMedia(
  file: File,
): Promise<CommunityUploadResponse> {
  const auth = storedAuth();
  let lastError: unknown = null;

  try {
    return await tryBlobUpload(file, auth.token);
  } catch (error) {
    lastError = error;
  }

  // Session likely expired (the blob path bypasses axios auto-refresh) —
  // rotate the tokens and retry once.
  const freshToken = await refreshSession();
  if (freshToken) {
    try {
      return await tryBlobUpload(file, freshToken);
    } catch (error) {
      lastError = error;
    }
  }

  const error = lastError;
  const status =
    error instanceof ApiError
      ? error.status
      : ((error as { status?: number })?.status ?? 0);
  const message =
    error instanceof Error ? error.message : "Upload failed.";

  if (status === 404) {
    // Blob route not mounted — local dev / self-hosted fallback.
    const formData = new FormData();
    formData.append("file", file);
    const res = await client.post("/community/upload", formData);
    return unwrap<CommunityUploadResponse>(res);
  }

  if (status === 401) {
    throw new Error("Your session expired — log in again and retry the upload.");
  }
  if (status === 403) {
    throw new Error(
      "Only admins can upload media. Log in with an organizer account.",
    );
  }
  if (/content.?type|not allowed/i.test(message)) {
    throw new Error(
      "That file type isn't supported — use JPG/PNG/WebP/GIF images or MP4/WebM/MOV videos.",
    );
  }
  if (/client token/i.test(message) && !freshToken) {
    throw new Error("Your session expired — log in again and retry the upload.");
  }
  throw new Error(message);
}
