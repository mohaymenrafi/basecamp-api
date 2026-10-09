import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { openApiDocument } from "../src/openapi/document.ts";

const out = "openapi/openapi.json";

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(openApiDocument, null, 2) + "\n");
console.log(`Wrote ${out}`);
