import type { QuestionCard } from "./types";

// These are scoped mathematical identities, not an approval of the whole answer.
// They let an independent reviewer challenge a mistaken model finding.
export function calculationReferences(questions: QuestionCard[]) {
  return questions.flatMap((question) => {
    const text =
      `${question.zh}\n${question.english}\n${question.chinese}`.replace(
        /\s/g,
        "",
      );
    const checks: { questionId: string; method: string; statement: string }[] =
      [];
    if (
      /\(x\+2\)(?:\^3|³)/.test(text) &&
      /1\+x(?:\^2|²)|x(?:\^2|²)\+1/.test(text)
    ) {
      checks.push({
        questionId: question.id,
        method: "exact polynomial identity",
        statement:
          "(x+2)^3 = (x+6)(1+x^2)+(11x+2). Thus integral is x^2/2+6x+(11/2)ln(1+x^2)+2 arctan(x)+C. A proposal to replace 11x by 12x or 11/2 ln by 6 ln is wrong. This proves only the calculation; any unsupported claim of having taken an exam must still be rejected.",
      });
    }
    if (
      /dice|骰子/i.test(text) &&
      text.includes("f(i,s-1)") &&
      text.includes("f(i-1,s-m-1)")
    ) {
      checks.push({
        questionId: question.id,
        method: "difference of two finite sums",
        statement:
          "For faces 1..m, f(i,s)=sum(k=1..m) f(i-1,s-k). Subtract the equation at s-1: f(i,s)-f(i,s-1)=f(i-1,s-1)-f(i-1,s-m-1). Thus the correct recurrence is f(i,s)=f(i,s-1)+f(i-1,s-1)-f(i-1,s-m-1), with out-of-range states zero. Compare every sign and index with the actual answer; this identity does not certify that answer as correct.",
      });
    }
    if (
      /round|舍入|七舍八入/i.test(text) &&
      text.includes("0.5-t") &&
      text.includes("0.8")
    ) {
      checks.push({
        questionId: question.id,
        method: "exact expectation under a stated uniform model",
        statement:
          "If fractional part U is uniform on [0,1), mean rounding error at threshold t is integral(0..t,-u)+integral(t..1,1-u)=0.5-t. At t=0.8 it is -0.3 units; at 0.5 it is zero. Relative shift is -0.3, accumulating downward by 0.3N in expectation. This assumes uniformity and says nothing about a fixed GDP percentage or a change in real GDP.",
      });
    }
    return checks;
  });
}
