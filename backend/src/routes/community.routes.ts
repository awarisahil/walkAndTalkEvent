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
import { communityUpload } from "../config/upload";
import { authenticate } from "../middleware/auth.middleware";
import { authorize } from "../middleware/role.middleware";

const router = Router();

router.get("/", listCommunityPostsController);

// Media upload: Vercel Blob (direct client upload) when BLOB_READ_WRITE_TOKEN
// is configured, local disk (multer) otherwise.
if (BLOB_UPLOAD_ENABLED) {
  router.post(
    "/upload",
    authenticate,
    authorize("ADMIN"),
    communityUploadTokenController,
  );
} else {
  router.post(
    "/upload",
    authenticate,
    authorize("ADMIN"),
    communityUpload.single("file"),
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
