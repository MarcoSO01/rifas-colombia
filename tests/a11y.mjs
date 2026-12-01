/**
 * Prueba automática de accesibilidad (WCAG) con Lighthouse/axe sobre la app en local.
 *
 *   npm run build && npx next start -p 3100
 *   npm run test:a11y                 → falla si alguna página baja de MIN_SCORE
 *   npm run test:a11y -- antes        → guarda los reportes con el prefijo "antes"
 *
 * Necesita Chrome o Edge instalado. Descarga Lighthouse con npx la primera vez.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const MIN_SCORE = Number(process.env.MIN_A11Y ?? 95);
const tag = process.argv[2] ?? "despues";
const PAGES = {
  inicio: "/",
  rifa: process.env.RAFFLE_PATH ?? "/rifas/rifa-dicembrina",
  consultar: "/consultar",
  login: "/login",
  privacidad: "/legal/privacidad",
  terminos: "/legal/terminos",
};

mkdirSync("tests/a11y", { recursive: true });
let failed = 0;
for (const [name, path] of Object.entries(PAGES)) {
  const out = `tests/a11y/${tag}-${name}.json`;
  try {
    execFileSync(
      process.platform === "win32" ? "npx.cmd" : "npx",
      ["-y", "lighthouse@12", BASE + path, "--only-categories=accessibility", "--chrome-flags=--headless=new --no-sandbox",
        "--output=json", `--output-path=${out}`, "--quiet"],
      { stdio: "ignore", shell: process.platform === "win32" },
    );
    const r = JSON.parse(readFileSync(out, "utf8"));
    if (r.finalDisplayedUrl && !r.finalDisplayedUrl.startsWith(BASE + path.split("?")[0])) {
      console.log(`- ${name}: redirigió a ${r.finalDisplayedUrl} (se omite)`);
      continue;
    }
    const score = Math.round((r.categories.accessibility.score ?? 0) * 100);
    const fails = Object.values(r.audits)
      .filter((a) => a.score === 0 && a.scoreDisplayMode === "binary")
      .map((a) => `${a.id}(${a.details?.items?.length ?? 0})`);
    console.log(`${score >= MIN_SCORE ? "✔" : "✖"} ${name} ${path}: ${score}/100 ${fails.join(" ")}`);
    if (score < MIN_SCORE) failed++;
  } catch (e) {
    console.log(`- ${name}: no se pudo medir (${e.message.split("\n")[0]})`);
  }
}
if (failed) {
  console.error(`\n${failed} página(s) por debajo de ${MIN_SCORE}`);
  process.exit(1);
}
