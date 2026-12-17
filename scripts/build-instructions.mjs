// Turns content/coach-instructions.md into a TypeScript module the app imports.
import { readFileSync, writeFileSync } from "node:fs";
const md = readFileSync(new URL("../content/coach-instructions.md", import.meta.url), "utf8");
const body = md.includes("\n---\n") ? md.split("\n---\n").slice(1).join("\n---\n").trim() : md.trim();
writeFileSync(
  new URL("../src/lib/coach/instructions.generated.ts", import.meta.url),
  `// Generated from content/coach-instructions.md. Edit that file, not this one.\nexport const COACH_INSTRUCTIONS = ${JSON.stringify(body)};\n`,
);
console.log(`coach instructions: ${body.length} characters`);
