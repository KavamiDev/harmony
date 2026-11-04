import { existsSync } from "node:fs";

// Local development: variables from .env. In production they come from the host.
// Imported first in main.ts: some modules read the environment as soon as they load.
if (existsSync(".env")) process.loadEnvFile(".env");
