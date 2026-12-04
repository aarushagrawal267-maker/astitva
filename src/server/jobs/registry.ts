// Job consumer registry (§7.2, §7.4). Importing this file registers every module's outbox
// consumers with platform `registerConsumer`. Each module appends exactly one line:
//   import "@/server/modules/<module>/consumers";
// Keep it to one import line per module (this is the only shared file).
import "server-only";

export {};
