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

function storedToken(): string | null {
  try {
    const raw = localStorage.getItem("event_platform_auth");
    return raw ? (JSON.parse(raw)?.token ?? null) : null;
  } catch {
    return null;
  }
}

/**
 * Uploads a photo/video. Prefers direct-to-Vercel-Blob streaming (bypasses
 * the serverless 4.5MB body limit). Only falls back to the multipart
 * endpoint when it doesn't exist at all (local dev); on Vercel, real
 * errors surface instead of masking them with a failing fallback.
 */
export async function uploadCommunityMedia(
  file: File,
): Promise<CommunityUploadResponse> {
  const token = storedToken();
  try {
    const blob = await blobUpload(file.name, file, {
      access: "public",
      handleUploadUrl: `${window.location.origin}/api/community/upload`,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    return { url: blob.url };
  } catch (error) {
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
    throw new Error(message);
  }
}
