import type { Request, Response } from "express";
import { handleUpload } from "@vercel/blob/client";
import { unauthorized } from "../utils/AppError";
import { asyncHandler } from "../utils/asyncHandler";
import type { AuthenticatedRequest } from "../middleware/auth.middleware";

export const BLOB_UPLOAD_ENABLED =
  process.env.VERCEL === "1" || Boolean(process.env.BLOB_READ_WRITE_TOKEN);

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
];

const MAX_SIZE_BYTES = 200 * 1024 * 1024; // 200 MB (direct-to-Blob, not limited by function body)

/**
 * Vercel Blob upload: the client (@vercel/blob/client's `upload()`) streams
 * the file directly to Blob storage; this endpoint only authorizes the
 * admin and mints the client token — the function never sees the bytes.
 */
export const communityUploadTokenController = asyncHandler(
  async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    if (!authReq.user) throw unauthorized();

    const jsonResponse = await handleUpload({
      body: req.body,
      request: req,
      // Explicit token when provided; otherwise the SDK uses the store
      // connected to this Vercel project automatically.
      ...(process.env.BLOB_READ_WRITE_TOKEN
        ? { token: process.env.BLOB_READ_WRITE_TOKEN }
        : {}),
      onBeforeGenerateToken: async (pathname: string) => {
        void pathname;
        return {
          allowedContentTypes: ALLOWED_TYPES,
          maximumSizeInBytes: MAX_SIZE_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ adminId: authReq.user?.userId }),
        };
      },
    });

    return res.status(200).json(jsonResponse);
  },
);
