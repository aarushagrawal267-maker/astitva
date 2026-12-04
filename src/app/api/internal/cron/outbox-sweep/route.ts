// §9.13 path for the outbox sweep (Vercel Cron, every minute); same handler as /api/internal/outbox.
export { GET, POST } from "../../outbox/route";
