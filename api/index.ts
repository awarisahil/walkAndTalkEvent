import { app } from "../backend/src/app";

/**
 * Vercel serverless entry: the full Express app handles every request
 * (routing/rewrites are defined in vercel.json). Never calls listen().
 */
export default app;
