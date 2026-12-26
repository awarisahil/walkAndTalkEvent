import type { Request, Response } from "express";
import { handleUpload } from "@vercel/blob";
import { badRequest, unauthorized } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";

export const BLOB_UPLOAD_ENABLED = Boolean(
  process.env.BLOB_READ_WRITE_TOKEN,
);

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

/**
 * Vercel Blob upload: the client (@vercel/blob's `upload()`) streams the
 * file directly to Blob storage; this endpoint only authorizes and mints
 * the token — the app function never sees the bytes (no 4.5MB limit).
 */
export const communityUploadTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw unauthorized();

    const jsonResponse = await handleUpload({
      body: req.body as Parameters<typeof handleUpload>[0]["body"],
      request: req,
      token: process.env.BLOB_READ_WRITE_TOKEN as string,
      onBeforeGenerateToken: async (pathname) => {
        // Authorization check happens here so only admins get tokens.
        const auth = req.headers.authorization ?? "";
        if (!auth.startsWith("Bearer ") || !req.user) {
          throw unauthorized();
        }
        return {
          allowedContentTypes: ALLOWED_TYPES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({
            adminId: req.user.userId,
            pathname,
          }),
        };
      },
      onUploadCompleted: async () => {
        // Nothing extra to record — the post row is created separately.
      },
    });

    return res.status(200).json(jsonResponse);
  },
);

export const blobUploadNotConfigured = () =>
  badRequest("Blob uploads are not configured on this deployment");
