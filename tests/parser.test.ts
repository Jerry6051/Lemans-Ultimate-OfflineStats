// 用真实成绩文件（车手名已匿名化）测试解析
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseResultsXml } from "../src/parser.ts";

const load = (name: string) => parseResultsXml(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));
const entry = (s: ReturnType<typeof load>[number], name: string) => {
  const e = s.entries.find((x) => x.name === name);
  assert.ok(e, `找不到 ${name}`);
  return e;
};

describe("练习赛（Paul Ricard）", () => {
  const [s] = load("practice.xml");

  it("读出 session 基本信息", () => {
    assert.equal(s.sessionType, "Practice1");
    assert.equal(s.trackCourse, "Paul Ricard - 3A");
    assert.equal(s.trackLength, 3752.4);
    assert.equal(s.entries.length, 5);
  });

  it("无效圈用 Score 流重建实际用时和分段", () => {
    const lap2 = entry(s, "Test Player").lapList.find((l) => l.num === 2)!;
    assert.equal(lap2.lapTime, null);
    assert.equal(lap2.rawTime, 102.673);
    assert.deepEqual([lap2.s1, lap2.s2, lap2.s3], [19.8564, 38.073, 44.744]);
  });

  it("回车库（Esc）的圈不算完成", () => {
    const laps = entry(s, "Test Player").lapList;
    assert.equal(laps.find((l) => l.num === 3)!.rawTime, null);
    assert.equal(laps.find((l) => l.num === 4)!.rawTime, null);
  });

  it("有效圈补上缺失的分段", () => {
    const lap = entry(s, "Driver 01").lapList.find((l) => l.num === 2)!;
    assert.equal(lap.lapTime, 85.7776);
    assert.equal(lap.s2, 34.32);
    assert.equal(lap.s3, 32.34);
  });

  it("换手：每圈记在实际开车的人名下", () => {
    const e = entry(s, "Test Player");
    assert.deepEqual(e.drivers, ["Test Player", "Teammate AI"]);
    assert.equal(e.lapList[0].driverName, "Teammate AI");
    assert.equal(e.lapList[1].driverName, "Test Player");
  });

  it("压线只留有判罚的，并且去重", () => {
    const tl = s.events.filter((e) => e.type === "TrackLimits");
    assert.equal(tl.length, 3);
    assert.ok(tl.every((e) => e.text === "Invalid Lap Cut Track"));
  });
});

describe("排位赛（富士）", () => {
  const [s] = load("qualify.xml");

  it("回车库的几种写法都不会产生假圈速", () => {
    for (const e of s.entries) {
      for (const l of e.lapList) {
        if (l.rawTime != null) assert.ok(l.rawTime > 95, `${e.name} 第 ${l.num} 圈 ${l.rawTime}s 不像真的一圈`);
      }
    }
  });

  it("你的最后一圈（回车库）没有用时", () => {
    const e = entry(s, "Test Player");
    assert.equal(e.bestLap, 103.3627);
    assert.equal(e.lapList.find((l) => l.num === 4)!.rawTime, null);
  });
});

describe("正赛（富士）", () => {
  const [s] = load("race.xml");

  it("起跑、完赛、冠军时间", () => {
    const me = entry(s, "Test Player");
    assert.equal(me.gridPos, 11);
    assert.equal(me.position, 13);
    assert.equal(me.finishTime, 1286.0792);
    assert.equal(me.bestLap, 103.256);
    assert.equal(me.lapList.length, 12);
    assert.ok(me.lapList.every((l) => l.lapTime !== null));
  });

  it("压线的无效圈照样重建，不会被当成假圈", () => {
    const laps = entry(s, "Driver 06").lapList;
    assert.deepEqual(
      [2, 3, 11].map((n) => laps.find((l) => l.num === n)!.rawTime),
      [103.02, 103.12, 103.28],
    );
  });

  it("第一圈从发车开始算", () => {
    // Driver 22 第一圈无效，靠 XML 里的发车时间重建
    const e = entry(s, "Driver 22");
    const lap1 = e.lapList[0];
    assert.equal(lap1.lapTime, null);
    assert.ok(lap1.rawTime! > 100 && lap1.rawTime! < 130);
  });

  it("进站圈和退赛", () => {
    const pit = entry(s, "Driver 14").lapList.find((l) => l.pit);
    assert.equal(pit?.num, 6);
    assert.equal(s.entries.filter((e) => e.finishStatus === "DNF").length, 3);
  });

  it("悬挂损坏记成事件", () => {
    assert.ok(s.events.some((e) => e.type === "Damage" && /suspension damage/.test(e.text)));
  });

  it("排位和正赛属于同一个活动", () => {
    const [q] = load("qualify.xml");
    assert.equal(q.eventStartedAt, s.eventStartedAt);
    assert.notEqual(q.startedAt, s.startedAt);
  });
});

it("不是成绩文件时报错", () => {
  assert.throws(() => parseResultsXml("<foo/>"), /RaceResults/);
});
