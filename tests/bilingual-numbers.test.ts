import test from "node:test";
import assert from "node:assert/strict";
import { numericClaims } from "../lib/bilingual-numbers";

test("numeric checks recognize equivalent units, dates, percent and formatting", () => {
  for (const [english, chinese] of [
    ["100,000 records", "10万条记录"],
    ["days 0 to n-1; at a day boundary", "第0天到第 n-1 天；在某一天分界"],
    ["20 percent", "百分之二十"],
    ["1 hour", "60分钟"],
    ["5 million", "500万元"],
    ["in June 2027", "2027年6月"],
    ["from May to August 2026", "2026年5月至8月"],
    ["20 per cent, 94.3 percent", "20%，94.3%"],
    ["in five to ten years", "5到10年"],
    ["a five-year plan", "5年计划"],
    ["1. Example\nUse 12 and 12.", "示例：使用12。"],
    ["ten minutes, five years, Top 10", "十分钟，五年，前十"],
    ["Step 1: 1.5³; 29, and 459", "第一步：1.5³；29，459"],
    ["round down 7, round up 8", "七舍八入"],
    [
      "convert binary number 00110100 to decimal",
      "将二进制00110100转换为十进制",
    ],
  ])
    assert.equal(numericClaims(english), numericClaims(chinese), english);
});

test("genuinely different values or units remain failures and modal May is not a month", () => {
  assert.notEqual(numericClaims("42 records"), numericClaims("43条记录"));
  assert.notEqual(numericClaims("20%"), numericClaims("20"));
  assert.notEqual(numericClaims("-5%"), numericClaims("5%"));
  assert.notEqual(numericClaims("5 years"), numericClaims("5分钟"));
  assert.notEqual(numericClaims("5 million"), numericClaims("5万元"));
  assert.equal(numericClaims("May I ask about your research?"), "");
});
