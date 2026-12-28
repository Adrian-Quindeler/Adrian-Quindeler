// Gera public/curriculo.pdf a partir da home já compilada em dist/.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const navegadores = [
    process.env.CHROME_PATH,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
];
const navegador = navegadores.find((caminho) => caminho && existsSync(caminho));

if (!navegador) {
    throw new Error("Chrome ou Edge não encontrado. Informe o caminho em CHROME_PATH.");
}

const site = "https://perfil-blue.vercel.app";
const pagina = resolve("dist/curriculo-temp.html");
const saida = resolve("public/curriculo.pdf");
const perfilTemp = mkdtempSync(join(tmpdir(), "curriculo-"));

// No PDF, os links dos projetos apontam para o site publicado e os demais links internos
// são removidos; arquivos locais viram caminhos relativos.
const html = readFileSync("dist/index.html", "utf8")
    .replace(/(<a\b[^>]*?) href="(\/projects\/[^"]*)"/g, `$1 href="${site}$2"`)
    .replace(/(<a\b[^>]*?) href="[/#][^"]*"/g, "$1")
    .replace(/(src|href)="\//g, '$1="./')
    .replaceAll('loading="lazy"', "");

try {
    writeFileSync(pagina, html);
    rmSync(saida, { force: true });

    const { error, status } = spawnSync(navegador, [
        "--headless",
        "--disable-gpu",
        "--no-first-run",
        `--user-data-dir=${perfilTemp}`,
        "--no-pdf-header-footer",
        "--virtual-time-budget=10000",
        `--print-to-pdf=${saida}`,
        pathToFileURL(pagina).href,
    ], { timeout: 60000 });

    if (error) throw error;
    if (status !== 0 || !existsSync(saida)) {
        throw new Error(`O navegador não gerou o PDF (código ${status}).`);
    }
    console.log(`PDF gerado em ${saida}`);
} finally {
    rmSync(pagina, { force: true });
    rmSync(perfilTemp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
