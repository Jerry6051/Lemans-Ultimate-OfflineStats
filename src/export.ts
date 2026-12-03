import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT } from "./config.ts";
import { t } from "./i18n.ts";

const scriptSafe = (s: string) => s.replace(/<\/script/gi, "<\\/script");

function replaceTag(html: string, tag: string, replacement: string): string {
  const i = html.indexOf(tag);
  if (i < 0) throw new Error(t("exportTagMissing", { tag }));
  return html.slice(0, i) + replacement + html.slice(i + tag.length);
}

export function buildExportHtml(dataJson: string): string {
  const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");
  const css = read("public/style.css");
  const i18n = read("public/i18n.js");
  const app = read("public/app.js");
  const chart = read("node_modules/chart.js/dist/chart.umd.min.js");
  const icon = readFileSync(resolve(ROOT, "public/icons/icon-192.png")).toString("base64");
  const safeJson = dataJson.replace(/</g, "\\u003c");

  let html = read("public/index.html");
  html = replaceTag(html, '<link rel="manifest" href="manifest.webmanifest">', "");
  html = replaceTag(html, '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">', "");
  html = replaceTag(html, '<link rel="icon" href="icons/icon-192.png">', `<link rel="icon" href="data:image/png;base64,${icon}">`);
  html = replaceTag(html, '<link rel="stylesheet" href="style.css">', `<style>\n${css}\n</style>`);
  html = replaceTag(html, '<script src="vendor/chart.umd.min.js"></script>', `<script>${scriptSafe(chart)}</script>`);
  html = replaceTag(html, '<script src="i18n.js"></script>', `<script>\n${scriptSafe(i18n)}\n</script>`);
  html = replaceTag(
    html,
    '<script src="app.js"></script>',
    `<script>window.__LMU_DATA__ = ${safeJson};</script>\n<script>\n${scriptSafe(app)}\n</script>`,
  );
  return html;
}
