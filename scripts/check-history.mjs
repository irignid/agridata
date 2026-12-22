/**
 * Sanity-check the national history behind the chart:
 *   node scripts/check-history.mjs [cropId]        (default 1 = paddy)
 * The source has one row per agricultural year (April-March) with twelve monthly figures. The app plots Yala as the
 * April-September sum and Maha as the October-March sum; this prints both, and their total, for every year.
 * (Checked for paddy: totals of 0.9-1.4 million ha a year, the right scale for Sri Lanka.)
 */
const BASE = process.env.DOA_BASE || "https://data.doa.gov.lk";
const cropId = process.argv[2] || "1";
const MONTHS = ["april", "may", "june", "july", "august", "september", "october", "november", "december", "january", "february", "march"];

const res = await fetch(`${BASE}/cropix/api/v1/historical/crop-cultivations/cropId/${cropId}`).catch((e) => {
  console.error(`request failed (${e.cause?.code || e.message})`);
  process.exit(1);
});
if (!res.ok) {
  console.error(`HTTP ${res.status}`);
  process.exit(1);
}
const json = await res.json();
const rows = Array.isArray(json) ? json : json.payloadDto ?? json.content ?? json.data ?? [];
const fmt = (n) => Math.round(n).toLocaleString("en-US");

console.log(`crop ${cropId}: ${rows.length} rows\n`);
console.log("year     yala (Apr-Sep)   maha (Oct-Mar)       total");
const seen = [];
for (const r of rows.slice().sort((a, b) => String(a.year).localeCompare(String(b.year)) || String(a.seasonName).localeCompare(String(b.seasonName)))) {
  const v = MONTHS.map((m) => Number(r[m]) || 0);
  const yala = v.slice(0, 6).reduce((a, b) => a + b, 0);
  const maha = v.slice(6).reduce((a, b) => a + b, 0);
  console.log(`${String(r.seasonName).padEnd(8)} ${fmt(yala).padStart(14)} ${fmt(maha).padStart(16)} ${fmt(yala + maha).padStart(11)}`);
  seen.push({ r, v });
}
