import { Router } from "express";
import { cronSweepController } from "../controllers/cron.controller";

const router = Router();

router.get("/sweep", cronSweepController);
router.post("/sweep", cronSweepController);

export default router;
