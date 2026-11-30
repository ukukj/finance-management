import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const API_CONTRACT_HASH = createHash("sha256")
  .update(readFileSync(new URL("../openapi/dashboard-api.json", import.meta.url)))
  .digest("hex");
