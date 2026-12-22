import { readFile } from "node:fs/promises";
import { createLoader, type DataFile, type Load } from "./data";

/** Reads the files of the repo, as the Worker reads them from the web. Only for the tests. */
export const repoData: Load = createLoader(async (path) => new Response(await readFile(`public${path}`, "utf8")));

/** The files of the repo with some of them changed, to try what they don't have today. */
export const withData = (changed: Partial<Record<DataFile, unknown>>): Load =>
  (async (file: DataFile) => changed[file] ?? repoData(file)) as Load;
