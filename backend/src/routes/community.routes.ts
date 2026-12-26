import { Router } from "express";
import {
  listCommunityPostsController,
  createCommunityPostController,
  deleteCommunityPostController,
  uploadCommunityMediaController,
} from "../controllers/community.controller";
import {
  communityUploadTokenController,
  BLOB_UPLOAD_ENABLED,
} from "../controllers/communityUpload.controller";
import { createCommunityUpload } from "../config/upload";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";

const router = Router();

router.get("/", listCommunityPostsController);

// Media upload: Vercel Blob (direct client upload) when BLOB_READ_WRITE_TOKEN
// is configured; local disk (multer) on self-hosted deployments. On Vercel
// without a Blob store the route stays unmounted (uploads unavailable).
if (BLOB_UPLOAD_ENABLED) {
  router.post(
    "/upload",
    authenticate,
    authorize("ADMIN"),
    communityUploadTokenController,
  );
} else if (process.env.VERCEL !== "1") {
  router.post(
    "/upload",
    authenticate,
    authorize("ADMIN"),
    createCommunityUpload().single("file"),
    uploadCommunityMediaController,
  );
}

router.post(
  "/",
  authenticate,
  authorize("ADMIN"),
  createCommunityPostController,
);
router.delete(
  "/:id",
  authenticate,
  authorize("ADMIN"),
  deleteCommunityPostController,
);

export default router;
