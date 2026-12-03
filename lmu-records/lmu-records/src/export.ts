// 导出成一个独立的 HTML 文件：页面、样式、Chart.js 和全部成绩都打包在里面，
// 不需要服务器、不需要网络，发给谁都能直接打开。
// 命令行入口见 export-cli.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ROOT } from "./config.ts";

/** 放进 <script> 里的内容不能出现 </script> */
const scriptSafe = (s: string) => s.replace(/<\/script/gi, "<\\/script");

function between(html: string, start: string, end: string, replacement: string): string {
  const a = html.indexOf(start);
  const b = html.indexOf(end);
  if (a < 0 || b < 0) throw new Error(`index.html 里找不到标记 ${start}`);
  return html.slice(0, a) + replacement + html.slice(b + end.length);
}

export function buildExportHtml(dataJson: string): string {
  const read = (p: string) => readFileSync(resolve(ROOT, p), "utf8");
  let html = read("public/index.html");
  const css = read("public/style.css");
  const app = read("public/app.js");
  const chart = read("node_modules/chart.js/dist/chart.umd.min.js");
  const icon = readFileSync(resolve(ROOT, "public/icons/icon-192.png")).toString("base64");

  html = between(
    html,
    "<!--inline:start-->",
    "<!--inline:end-->",
    `<link rel="icon" href="data:image/png;base64,${icon}">\n<style>\n${css}\n</style>\n<script>${scriptSafe(chart)}</script>`,
  );
  // JSON 里的 < 转义掉，避免数据里的文字提前结束 <script>
  const safeJson = dataJson.replace(/</g, "\\u003c");
  html = html.replace("<!--data-->", `<script>window.__LMU_DATA__ = ${safeJson};</script>`);
  html = between(html, "<!--inline-app:start-->", "<!--inline-app:end-->", `<script>\n${scriptSafe(app)}\n</script>`);
  return html;
}
