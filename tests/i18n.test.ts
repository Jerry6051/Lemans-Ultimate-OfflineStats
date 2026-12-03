import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";
import { getLanguage, setLanguage, t } from "../src/i18n.ts";
import { parseResultsXml } from "../src/parser.ts";

function loadWebDictionary(language: string) {
  const code = readFileSync(new URL("../public/i18n.js", import.meta.url), "utf8");
  const context = vm.createContext({
    navigator: { languages: [language], language },
    localStorage: { getItem: () => null, setItem: () => {} },
  });
  vm.runInContext(`${code}\nthis.I18N = I18N; this.LANG = LANG; this.t = t;`, context);
  return context as unknown as { I18N: Record<string, Record<string, string>>; LANG: string; t: (k: string, p?: object) => string };
}

describe("网页翻译", () => {
  const web = loadWebDictionary("zh-CN");

  it("中英文的条目完全一致", () => {
    assert.deepEqual(Object.keys(web.I18N.zh).sort(), Object.keys(web.I18N.en).sort());
  });

  it("没有空的翻译", () => {
    for (const lang of ["zh", "en"]) {
      for (const [key, value] of Object.entries(web.I18N[lang])) assert.ok(value.trim(), `${lang}.${key}`);
    }
  });

  it("按浏览器语言选默认语言", () => {
    assert.equal(loadWebDictionary("zh-TW").LANG, "zh");
    assert.equal(loadWebDictionary("en-US").LANG, "en");
    assert.equal(loadWebDictionary("de-DE").LANG, "en");
  });

  it("app.js 用到的每个条目都有翻译", () => {
    const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
    const used = new Set([...app.matchAll(/\bt\("(\w+)"/g)].map((m) => m[1]));
    for (const key of ["practice", "qualify", "warmup", "race", "evTrackLimits", "evIncident", "evDamage", "evPenalty"]) used.add(key);
    for (const key of used) assert.ok(key in web.I18N.en, `缺少 ${key}`);
  });
});

describe("命令行翻译", () => {
  it("按设置切换语言", () => {
    setLanguage("en");
    assert.equal(getLanguage(), "en");
    assert.equal(t("watching", { dir: "X" }), "Watching: X");
    setLanguage("zh");
    assert.equal(t("watching", { dir: "X" }), "正在监听：X");
  });

  it("解析错误也跟着语言走", () => {
    setLanguage("en");
    assert.throws(() => parseResultsXml("<foo/>"), /Not an rFactor\/LMU results file/);
    setLanguage("zh");
    assert.throws(() => parseResultsXml("<foo/>"), /不是 rFactor\/LMU 成绩文件/);
  });
});
