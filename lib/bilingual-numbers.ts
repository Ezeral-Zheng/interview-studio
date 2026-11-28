// Compare numeric values, not typography, unit spelling, or repetition frequency.
export function numericClaims(input: string) {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const words = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
    "eleven",
    "twelve",
  ];
  const digits: Record<string, number> = {
    零: 0,
    一: 1,
    二: 2,
    两: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
  };
  const chineseInteger = (value: string) => {
    let total = 0,
      section = 0,
      digit = 0;
    for (const char of value) {
      if (char in digits) digit = digits[char];
      else {
        const unit = (
          { 十: 10, 百: 100, 千: 1000, 万: 10000, 亿: 100000000 } as Record<
            string,
            number
          >
        )[char];
        if (unit < 10000) section += (digit || 1) * unit;
        else {
          total += (section + digit) * unit;
          section = 0;
        }
        digit = 0;
      }
    }
    return String(total + section + digit);
  };
  let text = input
    .replace(/，/g, ";") // Chinese clause separators are not thousands separators.
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (power) => "^" + power.normalize("NFKC"))
    .normalize("NFKC")
    .replace(/[−﹣]/g, "-")
    .replace(/负\s*(\d+(?:\.\d+)?)/g, "-$1")
    .replace(
      /百分之([零一二两三四五六七八九十百]+)/g,
      (_, value) => chineseInteger(value) + "%",
    )
    .replace(/^\s*(?:[-*]\s*)?\d+[.)、]\s+/gm, "")
    .replace(/\bStep\s+\d+\s*:/gi, "")
    .replace(/第[一二三四五六七八九十\d]+步[:：]/g, "")
    .replace(/某一天/g, "某日")
    .replace(/同一天/g, "同日")
    .replace(/每一天/g, "每日")
    .replace(
      /[零一二两三四五六七八九十百千万亿]+(?=分钟|年|个月|天|小时|秒|进制|舍|入)/g,
      chineseInteger,
    )
    .replace(
      /前([一二三四五六七八九十百]+)/g,
      (_, value) => "前" + chineseInteger(value),
    )
    .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, (number) =>
      number.replace(/,/g, ""),
    )
    .replace(/(\d+(?:\.\d+)?)\s*(万|亿|千|百)/g, (_, value, unit: string) =>
      String(
        Number(value) *
          ({ 万: 10000, 亿: 100000000, 千: 1000, 百: 100 }[unit] ?? 1),
      ),
    )
    .replace(
      /(\d+(?:\.\d+)?)\s*(million|billion|thousand)\b/gi,
      (_, value, unit: string) =>
        String(
          Number(value) *
            ({ million: 1e6, billion: 1e9, thousand: 1000 }[
              unit.toLowerCase()
            ] ?? 1),
        ),
    )
    .replace(
      /(\d+(?:\.\d+)?)\s+per\s*cent\b|(\d+(?:\.\d+)?)\s*percent\b/gi,
      (_, a, b) => `${a ?? b}%`,
    )
    .replace(/百分之\s*(\d+(?:\.\d+)?)/g, "$1%");
  const monthPattern = months.join("|");
  text = text.replace(
    new RegExp(
      `\\b(${monthPattern})(?=\\s+\\d{1,4}\\b|\\s*(?:to|and|[-–])\\s*(?:${monthPattern})\\b)`,
      "g",
    ),
    (month) => String(months.indexOf(month) + 1),
  );
  const wordPattern = words.join("|");
  const units = "years?|months?|weeks?|days?|hours?|minutes?|seconds?";
  text = text.replace(
    new RegExp(
      `\\b(?:${wordPattern})[-\\s]+(?:(?:to|or|and)\\s+(?:${wordPattern}|\\d+)\\s+)?(?:${units})\\b`,
      "gi",
    ),
    (phrase) =>
      phrase.replace(new RegExp(`\\b(${wordPattern})\\b`, "gi"), (word) =>
        String(words.indexOf(word.toLowerCase())),
      ),
  );
  const radices: Record<string, number> = {
    binary: 2,
    octal: 8,
    decimal: 10,
    hexadecimal: 16,
  };
  text = text.replace(
    /\b(?:to|in)\s+(binary|octal|decimal|hexadecimal)\b|\b(binary|octal|decimal|hexadecimal)(?=\s+(?:numbers?|digits?|integers?|representation)\b)/gi,
    (_, first, second) =>
      `base ${radices[String(first ?? second).toLowerCase()]}`,
  );
  const quantities: string[] = [];
  text = text.replace(
    /(?<![\w.])([-+]?\d+(?:\.\d+)?)[-\s]*(years?\b|months?\b|weeks?\b|days?\b|hours?\b|minutes?\b|seconds?\b|年|个月|周|天|小时|分钟|秒)/gi,
    (_, value, rawUnit: string, offset: number, source: string) => {
      if (
        /第\s*(?:[A-Za-z]\w*\s*[-+]?\s*)?$/.test(
          source.slice(Math.max(0, offset - 20), offset),
        )
      )
        return `${Number(value)} `;
      const number = Number(value),
        unit = rawUnit.toLowerCase();
      if (
        number >= 1900 &&
        number <= 2100 &&
        ["年", "year", "years"].includes(unit)
      )
        return `${number} `;
      const year = /^(年|years?)$/.test(unit),
        month = /^(个月|months?)$/.test(unit);
      if (year || month) quantities.push(`${number * (year ? 12 : 1)}@months`);
      else {
        const scale = /^(周|weeks?)$/.test(unit)
          ? 604800
          : /^(天|days?)$/.test(unit)
            ? 86400
            : /^(小时|hours?)$/.test(unit)
              ? 3600
              : /^(分钟|minutes?)$/.test(unit)
                ? 60
                : 1;
        quantities.push(`${number * scale}@seconds`);
      }
      return " ";
    },
  );
  return [
    ...new Set(
      [
        ...quantities,
        ...(text.match(/(?<![\w.])[-+]?\d+(?:\.\d+)?%?/g) ?? []),
      ].map((value) =>
        value.includes("@")
          ? value
          : value.endsWith("%")
            ? `${Number(value.slice(0, -1))}%`
            : String(Number(value)),
      ),
    ),
  ]
    .sort()
    .join(",");
}
