import type { Programme, Material, Report } from "./types";
import { unknownInterviewFlow } from "./interview-flow";
export function sampleMaterials(programmeId: string): Material[] {
  const afa = programmeId === "afa";
  return [
    {
      id: "fiction-cv",
      kind: "cv",
      name: "虚构学生-CV.txt",
      size: 240,
      type: "text/plain",
      parsed: true,
      createdAt: new Date().toISOString(),
      text: afa
        ? "虚构学生，仅用于产品演示。林同学学习会计，曾在课程项目中用Python清洗销售数据，并与同学核对异常记录。个人负责数据质量检查。项目局限是只分析了单一企业的数据。"
        : "虚构学生，仅用于产品演示。林同学学习计算机，曾在课程项目中为校园活动设计报名原型，并访谈同学了解流程问题。个人负责需求整理与原型测试。项目局限是没有完成真实收费验证。",
    },
    {
      id: "fiction-ps",
      kind: "ps",
      name: "虚构学生-PS.txt",
      size: 180,
      type: "text/plain",
      parsed: true,
      createdAt: new Date().toISOString(),
      text: afa
        ? "虚构学生，仅用于产品演示。希望结合会计判断与数据分析，理解业务问题和分析结果之间的联系。短期目标是在分析岗位中持续学习。"
        : "虚构学生，仅用于产品演示。希望学习如何把技术原型转化为有明确用户价值的产品。短期目标是在产品团队中持续学习。",
    },
  ];
}
export function makeSampleReport(
  p: Programme,
  materials = sampleMaterials(p.id),
  version = 1,
): Report {
  const a = p.id === "afa",
    label = "虚构学生，仅用于产品演示";
  const fact1 = a ? "个人负责数据质量检查。" : "个人负责需求整理与原型测试。";
  const fact2 = a
    ? "项目局限是只分析了单一企业的数据。"
    : "项目局限是没有完成真实收费验证。";
  const shared = a
    ? {
        zh: "在课程项目中，我用Python整理销售数据，重点检查异常记录。我负责数据质量检查，并与同学核对口径。这个经历让我理解，分析之前必须确认数据是否可靠。由于数据只来自单一企业，我不会把结论推广到整个行业。",
        en: "In a course project, I used Python to organise sales data and check unusual records. I was responsible for data quality checks and aligned definitions with my teammates. I learned that analysis starts with reliable data. As the data came from a single company, I would avoid extending the findings to the whole industry.",
      }
    : {
        zh: "在校园活动报名原型项目中，我负责需求整理与原型测试。我通过同学访谈理解流程问题，再把问题转成可以测试的界面。这个项目让我认识到，做出原型只是起点；没有真实收费验证时，不能声称已经证明商业价值。",
        en: "In a campus event registration prototype, I was responsible for organising requirements and testing the prototype. I interviewed fellow students to understand process problems and translated them into interfaces we could test. I learned that a prototype is only a starting point. Without a real payment test, I cannot claim that commercial value has been proven.",
      };
  const answers = [
    [
      a
        ? "我学习会计，希望把专业判断与数据分析结合。"
        : "我学习计算机，希望把技术实现与用户问题结合。",
      a
        ? "I study accounting and want to connect professional judgement with data analysis."
        : "I study computer science and want to connect technical implementation with user problems.",
    ],
    [
      a
        ? "我希望进一步理解会计问题如何转成可检验的分析任务。"
        : "我希望理解技术选择、团队协作与创业验证之间的关系。",
      a
        ? "I want to learn how accounting questions can become testable analytical tasks."
        : "I want to understand how technical choices connect with teamwork and venture validation.",
    ],
    [
      "我会先说明任务背景，再区分团队工作与我的个人行动。",
      "I would explain the context first, then distinguish the team outcome from my own actions.",
    ],
    [
      a
        ? "选择工具取决于数据结构和任务，不能只罗列软件名称。"
        : "技术选择应取决于用户需求和资源限制，不能只追求新技术。",
      a
        ? "Tool selection depends on the data structure and task, rather than a list of software names."
        : "Technology choices should reflect user needs and resource limits, rather than novelty alone.",
    ],
    [
      "我会先统一问题定义，再明确各自负责的部分，并用具体产出来检查进度。",
      "I would align on the problem, clarify responsibilities and check progress against concrete outputs.",
    ],
    [
      a
        ? "近期我希望在分析岗位中学习业务判断，并持续检视分析局限。"
        : "近期我希望加入产品团队，把需求理解和技术沟通练扎实。",
      a
        ? "In the near term, I hope to learn business judgement in an analytical role and keep reviewing limitations."
        : "In the near term, I hope to join a product team and improve my ability to understand needs and communicate about technology.",
    ],
    [
      "我会先核查课程官网，再选与自身能力缺口相关的内容，解释准备如何应用。",
      "I would verify the official course information, choose content related to my skill gaps and explain how I plan to apply it.",
    ],
    [
      "我想了解学生在实践项目中如何获得反馈，以及如何反思尚未解决的问题。",
      "I would ask how students receive feedback during practical projects and reflect on unresolved problems.",
    ],
  ];
  const sampleQuestions = [...(p.questions ?? [])];
  const practice = [
    ["请解释你的个人贡献。", "What was your individual contribution?"],
    ["项目有什么局限？", "What were the limitations?"],
    ["如何处理团队分歧？", "How would you handle disagreement?"],
    ["希望通过硕士学习补足什么？", "What do you hope to improve?"],
    ["如何验证下一步改进？", "How would you validate the next improvement?"],
    ["为什么现在继续深造？", "Why pursue further study now?"],
    ["你如何选择工具？", "How do you choose tools?"],
    ["想向面试官了解什么？", "What would you ask the interviewers?"],
  ];
  for (let i = 0; sampleQuestions.length < 8; i++) {
    const [zh, en] = practice[i];
    sampleQuestions.push({
      id: "fictional-practice-" + i,
      zh,
      en,
      theme: "个人延伸练习",
      sourceIds: [],
      intent: "根据虚构学生经历设计的练习，不代表历史面试原题",
    });
  }
  const core = sampleQuestions.slice(0, 8).map((q, i) => ({
    id: "c" + (i + 1),
    zh: q.zh,
    en: q.en,
    type: (q.sourceIds.length ? "history" : "practice") as
      | "history"
      | "practice",
    priority: i < 3 ? "优先练习" : "第二轮练习",
    intent: q.intent,
    logic: ["直接回应问题", "说明个人行动与依据", "交代局限及下一步"],
    english: answers[i][1] + " " + shared.en,
    chinese: answers[i][0] + shared.zh,
    tips: [
      "先理解逻辑，再用自己的话表达",
      "明确哪些结果属于团队，哪些行动由自己完成",
      label,
    ],
    sourceIds: q.sourceIds,
    evidence: ["f1", "f2"],
  }));
  const extensions = [
    ["你在项目中的具体贡献是什么？", "What exactly did you contribute?"],
    ["为什么选择这个方法？", "Why did you choose this approach?"],
    ["如何判断数据或反馈可靠？", "How did you assess reliability?"],
    ["如果重新开始，会改变什么？", "What would you change if starting again?"],
    ["团队意见不一致时怎么办？", "How would you handle disagreement?"],
    ["项目最大的局限是什么？", "What was the main limitation?"],
    ["如何衡量改进是否有效？", "How would you evaluate improvement?"],
    ["遇到陌生工具如何学习？", "How would you learn an unfamiliar tool?"],
    ["为什么现在申请硕士？", "Why pursue a master’s degree now?"],
    ["如何把课堂学习转成实践？", "How would you apply classroom learning?"],
    [
      "职业目标变化时如何调整？",
      "How would you adapt if your career goals changed?",
    ],
    ["你还需要补足什么能力？", "Which skills do you still need to develop?"],
  ].map(([zh, en]) => ({
    zh,
    en,
    intent: "延伸练习题，不代表已核实的历史原题",
    outline: [
      "选择相关经历作为依据",
      "解释个人行动与选择",
      "说明局限及待验证事项",
    ],
    sourceIds: [],
  }));
  return {
    id: crypto.randomUUID(),
    version,
    title: p.shortName + " · " + label,
    programmeId: p.id,
    fictional: true,
    createdAt: new Date().toISOString(),
    knowledgeVersion: p.version,
    summary: label + "。本报告演示交付结构；示例中的个人经历均为虚构。",
    priorities: [
      "先练一分钟介绍与申请动机",
      "用个人职责解释项目，避免只报团队成果",
      "准备工具选择、局限和下一步追问",
    ],
    overview: p.summary,
    interviewFlow: unknownInterviewFlow(
      "此为虚构演示。现有示例未提供实际邀请，面试形式、语言、人数、时长和具体顺序尚未确认。",
    ),
    themes: (p.questions ?? []).map((q) => ({
      name: q.theme,
      intent: q.intent,
      avoid: "避免把历史自述当作本次面试安排",
    })),
    positioning: a
      ? "会计背景与分析实践的交叉学习者；用数据质量意识解释专业判断。"
      : "技术背景与用户验证的连接者；区分原型实现、用户价值与商业验证。",
    strengths: [
      { title: "具体个人职责", evidence: fact1 },
      { title: "能够反思项目局限", evidence: fact2 },
    ],
    core,
    extensions,
    plan: [
      {
        day: "第一天",
        tasks: ["核对项目官网与邀请要求", "梳理核心经历和个人职责"],
      },
      {
        day: "第二天",
        tasks: ["录音练习核心问答", "针对工具和项目局限进行追问"],
      },
      {
        day: "面试前",
        tasks: ["进行模拟面试并控制回答长度", "确认设备、时区及面试要求"],
      },
    ],
    gaps: [
      "本次面试形式与时间须以学生实际邀请为准",
      "课程信息和未来安排须核查项目官网",
    ],
    sources: p.sources ?? [],
    facts: [
      {
        id: "f1",
        materialId: materials.find((m) => m.kind === "cv")?.id ?? "fiction-cv",
        quote: fact1,
      },
      {
        id: "f2",
        materialId: materials.find((m) => m.kind === "cv")?.id ?? "fiction-cv",
        quote: fact2,
      },
    ],
    checks: [],
    model: "fictional-fixture-v1",
  };
}
