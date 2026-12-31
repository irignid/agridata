#!/usr/bin/env node
/**
 * Calls DOA endpoints directly and shows what comes back, so you can see the real response shape
 * (or why it fails) before any code is written for it.
 *
 *   node scripts/probe.mjs /cropix/api/v1/geo-data/agriculture-seasons/all-seasons
 *   node scripts/probe.mjs /cropix/api/v1/crop-details/crops --all                 (print everything)
 *   node scripts/probe.mjs /cropix/api/v1/crop-details/crops --out crops.json      (save everything)
 *   node scripts/probe.mjs /cropix/api/v1/crop-details/crops --fields id,cropId,description   (one line per item)
 *   node scripts/probe.mjs <path1> <path2> <path3>      (several paths: a short summary of each, 0.3 s apart)
 *   node scripts/probe.mjs --list scripts/candidates.txt   (paths from a file, one per line; # starts a comment)
 *   node --env-file=.env scripts/probe.mjs <path> --token     (also send DOA_API_KEY)
 *   node scripts/probe.mjs https://other.host/api/...          (a full URL: any other API; the DOA key is never sent to it)
 *
 * Use the exact path from the Public APIs list, starting with /cropix/ and with {placeholders}
 * replaced by real values. The token is only sent when you add --token, and is never printed.
 *
 * On Windows cmd, put a path in double quotes if it contains & (for example ?page=1&size=25), and never
 * type < or > in a command: cmd treats them as file redirection.
 */
import { readFileSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const flags = new Set();
const paths = [];
let outFile;
let fields;
let listFile;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--out") outFile = args[++i];
  else if (a === "--fields") fields = (args[++i] || "").split(",").filter(Boolean);
  else if (a === "--list") listFile = args[++i];
  else if (a.startsWith("--")) flags.add(a);
  else paths.push(a);
}
if (listFile) {
  for (const line of readFileSync(listFile, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (t && !t.startsWith("#")) paths.push(t);
  }
}
const flag = (name) => flags.has(name);
const pick = (obj, dotted) => dotted.split(".").reduce((o, k) => o?.[k], obj);

if (paths.length === 0 || paths.some((p) => !p.startsWith("/") && !/^https?:\/\//i.test(p))) {
  console.error("Usage: node scripts/probe.mjs /cropix/api/v1/<endpoint> | https://full.url/... [more] [--list file] [--all] [--out file.json] [--fields a,b] [--token]");
  process.exit(1);
}

const base = (process.env.DOA_API_BASE || "https://data.doa.gov.lk").replace(/\/+$/, "");
const token = flag("--token") ? process.env.DOA_API_KEY || "" : "";
if (flag("--token") && !token) console.error("(--token given but DOA_API_KEY is empty; sending no token)");
const many = paths.length > 1;

// For a non-DOA API: the first list in the response (top level, under `data`, or under `data.<key>`), so its shape can be shown.
function firstList(parsed) {
  if (Array.isArray(parsed)) return parsed;
  const holders = [parsed, parsed?.data];
  for (const h of holders) {
    if (!h || typeof h !== "object") continue;
    for (const v of Object.values(h)) if (Array.isArray(v)) return v;
  }
  return undefined;
}

async function probeOne(path, index) {
  const external = /^https?:\/\//i.test(path);
  try {
    const res = await fetch(external ? path : base + path, {
      headers: { Accept: "application/json", ...(token && !external ? { Authorization: token } : {}) },
      signal: AbortSignal.timeout(15_000),
    });
    const text = await res.text();
    console.log(`GET ${path}`);
    console.log(`  status : ${res.status} ${res.statusText}${res.redirected ? " (redirected)" : ""}`);
    console.log(`  type   : ${res.headers.get("content-type") ?? "none"}   size: ${text.length} chars`);

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      console.log(text.length === 0 ? "  body   : (empty)" : `  body is not JSON. Starts with: ${JSON.stringify(text.slice(0, 300))}`);
      return;
    }

    const payload = external ? firstList(parsed) : parsed?.payloadDto;
    if (external) {
      const keys = (o) => (o && typeof o === "object" && !Array.isArray(o) ? Object.keys(o).join(", ") : "-");
      console.log(`  keys   : ${keys(parsed)}${parsed?.data && !Array.isArray(parsed.data) ? `   data keys: ${keys(parsed.data)}` : ""}`);
      if (Array.isArray(payload)) {
        console.log(`  items  : ${payload.length}`);
        if (payload[0] && typeof payload[0] === "object") console.log(`  fields : ${Object.keys(payload[0]).join(", ")}`);
        if (payload.length) {
          const first = JSON.stringify(payload[0]);
          console.log(`  first  : ${first.length > 300 ? first.slice(0, 300) + "..." : first}`);
        }
      }
    } else if (Array.isArray(payload)) {
      console.log(`  items  : ${payload.length}   (totalElements ${parsed.totalElements}, totalPages ${parsed.totalPages}, page size ${parsed.size})`);
      if (payload[0] && typeof payload[0] === "object") console.log(`  fields : ${Object.keys(payload[0]).join(", ")}`);
    } else {
      // Not a list: a single number, an object, or null. Show it compactly so nothing is hidden.
      const shown = JSON.stringify(payload ?? null);
      console.log(`  payload: ${shown.length > 400 ? shown.slice(0, 400) + "..." : shown}${parsed?.message ? `   message: ${JSON.stringify(parsed.message)}` : ""}`);
    }

    if (many && !flag("--all") && !fields && !outFile) return; // summaries only when probing several paths

    if (fields && Array.isArray(payload)) {
      const present = fields.filter((f) => payload.some((item) => pick(item, f) !== undefined)); // skip columns this endpoint lacks
      console.log(`\n  ${present.join(" | ")}`);
      for (const item of payload) console.log("  " + present.map((f) => String(pick(item, f))).join(" | "));
    }

    const pretty = JSON.stringify(parsed, null, 2);
    if (outFile) {
      const target = many ? outFile.replace(/(\.\w+)?$/, `.${index + 1}$1`) : outFile;
      writeFileSync(target, pretty);
      console.log(`  saved full response to ${target}`);
    } else if (!fields || flag("--all")) {
      console.log("\n" + (flag("--all") || pretty.length <= 3000 ? pretty : pretty.slice(0, 3000) + "\n... (cut; add --all or --out file.json for everything)"));
    }
  } catch (e) {
    const code = e?.cause?.code;
    console.log(`GET ${path}\n  request failed (${e?.name ?? "error"}${code ? `, ${code}` : ""})`);
  }
}

for (const [i, p] of paths.entries()) {
  if (i > 0) {
    await new Promise((r) => setTimeout(r, 300)); // be polite: no fast loops
    console.log();
  }
  await probeOne(p, i);
}
