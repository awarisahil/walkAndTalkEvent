import type { Request, Response } from "express";
import { expireStaleReservations } from "../services/reservation.service";
import { asyncHandler } from "../utils/asyncHandler";
import { ok } from "../utils/response";
import { unauthorized } from "../utils/AppError";

export const NOT_CONFIGURED = "cron-not-configured";

/**
 * Vercel Cron target: releases expired payment reservations every 5 min.
 * Protected by a shared secret (Vercel sends Authorization: Bearer <secret>).
 */
export const cronSweepController = asyncHandler(
  async (req: Request, res: Response) => {
    const secret = process.env.CRON_SECRET;
    if (!secret) {
      return res.status(404).json({
        success: false,
        message: "Cron is not enabled on this deployment",
      });
    }

    const auth = req.headers.authorization ?? "";
    if (auth !== `Bearer ${secret}`) {
      throw unauthorized("Invalid cron secret");
    }

    const expired = await expireStaleReservations();

    return ok(res, { expired });
  },
);
