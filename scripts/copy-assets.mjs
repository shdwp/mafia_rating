import { copyFile, cp, mkdir } from "node:fs/promises";

await mkdir("dist", { recursive: true });
await copyFile("appsscript.json", "dist/appsscript.json");
await cp("src/presentation", "dist/presentation", {
  force: true,
  recursive: true,
  filter: (source) => source.endsWith(".html") || !source.includes("."),
});
