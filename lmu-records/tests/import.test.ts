// 导入数据库 → 生成数据集 → 导出 HTML
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { buildDataset } from "../src/dataset.ts";
import { openDb } from "../src/db.ts";
import { buildExportHtml } from "../src/export.ts";
import { importFile, importPath } from "../src/importer.ts";

const fixtures = fileURLToPath(new URL("./fixtures", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "lmu-test-"));
after(() => rmSync(dir, { recursive: true, force: true }));

describe("导入", () => {
  const db = openDb(join(dir, "records.db"));
  const silent = () => {};
  // 先导入，下面的测试都基于这次导入
  const firstImport = importPath(db, fixtures, ["Test Player"], silent);

  it("导入整个文件夹", () => {
    assert.deepEqual(firstImport, { imported: 3, updated: 0, skipped: 0, failed: 0 });
  });

  it("同一个文件再导入会跳过", () => {
    assert.equal(importFile(db, join(fixtures, "race.xml"), ["Test Player"]), "skipped");
  });

  it("名字匹配不区分大小写", () => {
    const db2 = openDb(join(dir, "case.db"));
    importPath(db2, fixtures, ["test player"], silent);
    const n = db2.prepare("SELECT COUNT(*) AS n FROM entries WHERE is_me = 1").get() as { n: number };
    assert.equal(n.n, 3);
  });

  describe("数据集", () => {
    const data = buildDataset(db, ["Test Player"]);

    it("包含全部 session，按时间倒序", () => {
      assert.equal(data.sessions.length, 3);
      assert.deepEqual(data.sessions.map((s) => s.type), ["Practice1", "Race", "Qualify"]);
    });

    it("只有你的车带每圈明细", () => {
      const race = data.sessions.find((s) => s.type === "Race")!;
      const me = race.entries.find((e) => e.me)!;
      assert.equal(me.lapList?.length, 12);
      assert.equal(me.grid, 11);
      assert.ok(race.entries.filter((e) => !e.me).every((e) => e.lapList === undefined));
    });

    it("版本号在数据不变时保持一致", () => {
      assert.equal(buildDataset(db, ["Test Player"]).version, data.version);
      assert.notEqual(buildDataset(db, ["Someone Else"]).version, data.version);
    });

    it("导出的 HTML 是自包含的", () => {
      const html = buildExportHtml(JSON.stringify(data));
      assert.ok(html.includes("window.__LMU_DATA__"));
      assert.ok(!/<script src=/.test(html), "不应该引用外部脚本");
      assert.ok(!/<link rel="stylesheet"/.test(html), "不应该引用外部样式");
    });
  });
});
