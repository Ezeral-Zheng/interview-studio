"""Build a traceable local import from reviewed HKU CS caches. No network calls."""
from pathlib import Path
import json
import re
import hashlib
from datetime import datetime, timezone

APP = Path(__file__).resolve().parents[1]
ROOT = APP.parents[1]
RESEARCH = ROOT / "hku-cs-research"
OUT = APP / "data/knowledge-imports/hku-cs"
OUT.mkdir(parents=True, exist_ok=True)
ledger_path = RESEARCH / "student-full/internal-ledger.json"
compendium_path = RESEARCH / "compendium/compendium.json"
ledger = json.loads(ledger_path.read_text())
compendium = json.loads(compendium_path.read_text())
sources = {s["number"]: s for s in compendium["sources"]}
entries = {e["id"]: e for e in compendium["entries"]}
verified_at = datetime.now(timezone.utc).isoformat()
# AGENTS.md: all HKU MSc CS tracks share the existing HKUCS knowledge scope.
excluded_sources = {}
excluded_questions = {30: "抽屉与硬币的抽样机制缺失，无法唯一确定条件概率；不补造等概率假设。"}

translations = {
45: "Introduce yourself in 1 minute.",
46: "Introduce yourself in 2 minutes.",
47: "What is your position in the authorship order of your paper?",
48: "Please introduce yourself.",
49: "In 3 minutes, introduce your name, undergraduate subject and university, projects, internships, and future plans.",
50: "Using research, internship, or work experience from your CV or personal statement, explain the difficulties you encountered, how you solved them, the tools you used, and your working process.",
51: "What are the inputs and outputs of a component you used in your project?",
52: "Describe your internship experience. What was the most difficult problem you encountered?",
53: "What specific responsibilities did you have during this internship?",
54: "Describe your work or project experience and explain your individual role.",
55: "What was your most challenging project? How did you overcome the difficulties, and what did you learn?",
56: "What data science projects have you worked on?",
57: "What was the most complex programming task you completed without relying on AI?",
58: "Which AI tools have you used?",
59: "Where did you travel from for this interview, and how long did the journey take?",
60: "What did you learn in your statistics course?",
61: "What did you learn in your artificial intelligence course, and what coursework did you complete?",
62: "Which university course were you most satisfied with?",
63: "Which subject course did you enjoy most, and what did you learn? Explain one technical method or concept from it in detail.",
64: "Have you studied material related to the written-test content you found difficult? Why did you still find it difficult?",
65: "Why do you want to study in Hong Kong?",
66: "What are your future career plans, including your longer-term goals?",
67: "Which courses interest you?",
68: "If your goal is to improve your programming skills and find a job, why invest time and money in a master's degree rather than seek employment directly?",
69: "Why do you want to pursue a master's degree in computer science?",
70: "Why have you chosen the University of Hong Kong?",
71: "If you chose Hong Kong for its international environment, why are you not considering other countries?",
72: "Which computer science research questions or areas interest you?",
73: "What is your view of your chosen specialisation and other related specialisations?",
74: "Why have you decided to return to education after gaining work experience?",
75: "What will you do if you are not admitted?",
76: "What is your academic ranking?",
77: "If you receive an offer, will you enrol?",
78: "Which written-test question did you find most difficult? Explain or solve it again.",
79: "How do you understand O(n) time complexity? Explain what it means.",
80: "Write an algorithm for computing the Fibonacci sequence on paper and explain your approach.",
81: "Why have you forgotten basic calculus that you previously studied? How would you avoid the same problem during your master's studies?",
82: "Explain which of the written-test statements are propositions and which are not, giving your reasons.",
83: "In the conditional-probability question you just attempted, what is the condition, and what are the relevant events?",
84: "Was today's written test difficult? Which part was the most difficult?",
85: "Do you think you could score 80 on today's written test?",
86: "Explain your approach to the written programming question and how much of the solution you completed.",
87: "What did you think of the Roman-numeral conversion problem? Are there other solutions besides the method you used?",
88: "Which pairs should be counted in the adjacent-increasing-pairs question? Explain your interpretation and coding approach.",
89: "Among 9 coins, 1 is counterfeit and lighter than the others. How can you identify it using the fewest balance-scale weighings? Write your reasoning on paper.",
90: "Given an array of stock prices over n days, how can you maximise profit under a 2-transaction limit? A previous transaction must be completed before starting another. Discuss your approach.",
91: "There are n dice, each with m faces numbered from 1 to m. How can you count the outcomes whose total is x? Discuss an algorithm.",
92: "After hearing your group member's solution, do you have anything to add or a different approach?",
93: "Suggest 3 keywords related to AI, computer science, or data science.",
94: "Discuss AI's impact on human intelligence, including benefits, drawbacks, and possible developments over the next 5 years.",
95: "Suggest 3 keywords that interest you, to help choose a discussion topic.",
96: "Discuss the current context, benefits, drawbacks, and future of AI-assisted coding. After the group discussion, give a short presentation and exchange questions and answers with another group.",
97: "In pairs, discuss the impact of AI on education.",
98: "What have we lost through using AI?",
99: "Why do we continue to use AI?",
100: "How should we respond to the development of AI?",
101: "Which keywords come to mind when you think of AI?",
102: "Prepare a group presentation on Healthcare Agents, with each member responsible for part of it. Afterwards, the 2 groups ask and answer each other's questions.",
103: "Imagine you work for Tencent and must make a proposal to the CEO. Which areas should the company focus on over the next 5 to 10 years? Discuss and present as a group.",
104: "What applications does AI have in everyday life?",
105: "What are AI's drawbacks, and what is your view of its role in providing emotional support?",
106: "Discuss the future development of AI and the ethical issues involved.",
107: "Which technologies do you think have strong prospects over the next 10 years?",
108: "What is your view of the future of multimedia technology?",
109: "Will AI replace human beings?",
110: "How can individuals and schools avoid excessive dependence on AI in learning and education?",
111: "What would happen to China's GDP if the usual rounding rule were changed to rounding down through 7 and up from 8?",
112: "Discuss whether a Chinese company could become one of the world's Top 10 companies within the next 5 years.",
113: "Should primary-school pupils be prohibited from using AI chat tools? Divide into opposing teams, discuss within each team, state your positions, and exchange questions and responses.",
114: "Should a hospital use 1 general-purpose large model or a pipeline of 3 smaller models? Take opposing positions, discuss, and debate the 2 approaches.",
115: "You work at a startup whose existing system is highly coupled. A new contract requires 3 additional features. Option A is to rewrite the entire system, taking an estimated 6 to 7 months with a risk of not finishing, then add the features in a few days. Option B is to refactor parts of the code while adding the features. Discuss in groups and defend your assigned option.",
116: "Debate the regulation of AI.",
}

def clean(text):
    text = re.sub(r"https?://\S+", "[链接省略]", text)
    text = re.sub(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", "[邮箱省略]", text, flags=re.I)
    text = re.sub(r"(?:\+?86[- ]?)?1[3-9]\d{9}", "[电话省略]", text)
    return text.strip()

def source_id(number):
    return "xhs-" + sources[number]["noteId"]

def support(ref):
    e = entries[ref]
    s = sources[e["sourceNumber"]]
    quote = clean(e["evidence"]["anchor"])
    corpus = [clean(s["body"])] + [clean(im.get("ocr") or "") for im in s["images"]]
    assert quote and any(quote in text for text in corpus), (ref, quote)
    return {"sourceId": source_id(s["number"]), "quote": quote}

questions = []
mapping = []
for original in ledger["questions"]:
    q = dict(original)
    number = q["number"]
    refs = [r for r in q["refs"] if entries[r]["sourceNumber"] not in excluded_sources]
    if number in excluded_questions or not refs:
        mapping.append({"originalNumber": number, "imported": False, "reason": excluded_questions.get(number, "仅有方向归属冲突来源"), "originalRefs": original["refs"]})
        continue
    if number == 19:
        q["body"] = "对于有 n 个顶点、e 条边的图，深度优先搜索（DFS）的时间复杂度如何分析？"
        refs.append("S007-W01")
    if number == 38:
        q["title"] = "两种不同字符的最长子串"
        q["body"] = "给定一个字符串，求只包含两种不同字符的最长子串。要求时间复杂度为 O(n)。"
    if number == 41:
        refs = [r for r in refs if r != "S040-W12"]
    if number == 91:
        q["body"] = "有 n 个骰子，每个骰子有 m 面，点数为 1 至 m。如何计算所有骰子的点数之和为 x 的情况数？请讨论算法思路。"
    written = q["category"].startswith(("选择题", "大题"))
    mode = "written" if written else "oral"
    answer_mode = "written" if written else "debate" if q["category"] == "分组辩论" else "discussion" if q["category"].startswith("小组讨论") else "knowledge" if number in [79, 80, 82, 83, 88, 89] else "mixed" if "技术讲解" in q["category"] else "personal"
    item = {"id": f"hku-cs-q{number:03d}", "title": q["title"], "zh": q["body"], "en": q["body"] if written else translations[number], "theme": q["category"], "mode": mode, "answerMode": answer_mode, "sourceIds": list(dict.fromkeys(support(r)["sourceId"] for r in refs)), "support": [support(r) for r in refs], "intent": "完成题目要求的推导或实现" if written else "围绕原问题说明个人经历、知识或论证思路"}
    questions.append(item)
    mapping.append({"originalNumber": number, "imported": True, "questionId": item["id"], "originalRefs": original["refs"], "importedRefs": refs, "evidence": [{"ref": r, "sourceNumber": entries[r]["sourceNumber"], "location": entries[r]["evidence"]["location"], "quote": support(r)["quote"]} for r in refs]})

# Preserve the separately reported constraint instead of silently dropping it.
roman = {"id": "hku-cs-q117", "title": "4000以内十进制数转罗马数字", "zh": "编写程序，将4000以内的十进制数转换为罗马数字。可使用 C、C++、Java 或 Python。", "en": "Write a program in C, C++, Java, or Python to convert a decimal integer within 4000 to Roman numerals.", "theme": "大题：编程与算法", "mode": "written", "answerMode": "written", "sourceIds": [source_id(40)], "support": [support("S040-W12")], "intent": "按原题范围实现转换"}
questions.append(roman)
mapping.append({"originalNumber": 41, "imported": True, "questionId": roman["id"], "importedRefs": ["S040-W12"], "reason": "保留该来源明确的4000以内约束；与未记范围的通用任务分开。"})

def flow_support(number, quote):
    assert quote in clean(sources[number]["body"]), (number, quote)
    return {"sourceId": source_id(number), "quote": quote}

flow_steps = [
    ("笔试", "历史笔试包含选择题和编程题，常见时长为45分钟。", [flow_support(19, "11 个选择+1 个算法题，45mins")]),
    ("自我介绍与个人问答", "部分场次先进行简短自我介绍，再围绕CV、PS、项目经历或申请动机提问。", [flow_support(7, "一分钟计时自我介绍"), flow_support(5, "会对着每个人的cv/ps轮流提问"), flow_support(11, "why HK")]),
    ("笔试复盘与技术讲解", "部分场次要求解释笔试难题、讲解算法，或在纸上重新完成题目。", [flow_support(11, "每个人纸上写一道斐波那契算法"), flow_support(44, "教授依次问思路，问在卷子上写了多少")]),
    ("小组讨论与辩论", "围绕算法问题或开放话题组内讨论，再陈述思路、提问与回应；部分场次采用正反方辩论。", [flow_support(44, "先讨论五分钟（需要用英语讨论）"), flow_support(45, "正方代表1min发言-反方五人轮流提问")]),
    ("向考官提问", "部分场次留有向考官提问的环节。", [flow_support(44, "反问环节")]),
]
flow = {"overview": "历史笔面试包括笔试和小组面试。笔试常为45分钟，面试约40至60分钟，部分历史场次要求用英语讨论或辩论；具体任务、分组及先后顺序随场次变化。", "steps": [{"title": title, "description": text, "preparation": "", "basis": "history", "sourceIds": list(dict.fromkeys(x["sourceId"] for x in evidence)), "materialIds": [], "support": evidence} for title, text, evidence in flow_steps], "variations": ["有的场次先面试后笔试，也有先笔试后面试的安排。", "自我介绍、讨论及反问的设置因场次而异，实际安排以学校邀请和当场要求为准。"]}
used_ids = {sid for q in questions for sid in q["sourceIds"]} | {sid for st in flow["steps"] for sid in st["sourceIds"]}
platform_sources = []
for n in ledger["selectedPosts"]:
    if n in excluded_sources or source_id(n) not in used_ids:
        continue
    s = sources[n]
    assert not any(im.get("ocrError") for im in s["images"]), n
    body = clean(s["body"])
    image_texts = [{"index": i + 1, "status": "complete" if clean(im.get("ocr") or "") else "empty", **({"text": clean(im.get("ocr") or "")} if clean(im.get("ocr") or "") else {})} for i, im in enumerate(s["images"])]
    platform_sources.append({"id": source_id(n), "title": clean(s["title"]), "url": s["url"], "excerpt": (body or next((i["text"] for i in image_texts if "text" in i), s["title"]))[:220], "content": body, "type": s["sourceType"], **({"publishedAt": s["publishedAt"]} if s.get("publishedAt") else {}), **({"images": image_texts} if image_texts else {})})

written = [q for q in questions if q["mode"] == "written"]
programme = {"id": "target-5d29f897894f3c729736049b9311a6c0f8f3a265fd9027a40ef023af6420e58a", "schoolId": "the-university-of-hong-kong", "school": "香港大学", "name": "Master of Science in Computer Science - General Stream", "shortName": "CS", "aliases": ["CS", "MSc CS", "Computer Science", "MSc in Computer Science - General Stream"], "schoolAliases": ["HKU", "The University of Hong Kong"], "status": "ready", "formatVersion": 4, "questionMinimumPolicy": 1, "version": 1, "updatedAt": verified_at, "sourceCount": len(platform_sources), "questionCount": len(questions), "summary": "按实际题型整理香港大学计算机科学的历史笔试与面试问题，涵盖个人问答、小组讨论和分组辩论。", "sources": platform_sources, "questions": questions, "interviewFlow": flow, "writtenExam": {"status": "present", "evidence": [{**flow_support(19, "11 个选择+1 个算法题，45mins"), "finding": "present"}, {**flow_support(40, "笔试部分11选择+1算法，时长45min"), "finding": "present"}], "questions": [{"id": q["id"], "text": q["zh"], "sourceIds": q["sourceIds"], "completeness": "recall"} for q in written]}}
assert len({q["id"] for q in questions}) == len(questions)
assert all(set(q["sourceIds"]) <= {s["id"] for s in platform_sources} for q in questions)
(APP / "lib/curated-hku-cs.json").write_text(json.dumps(programme, ensure_ascii=False, indent=2) + "\n")
record = {"kind": "existing-cache-import", "programmeId": programme["id"], "retrievedAt": "2026-11-05", "verifiedAt": verified_at, "newPaidRequests": 0, "scope": "HKU MSc CS所有track共用资料库；按AGENTS.md复用25Fall/26Fall历史HKUCS记录，保留来源原始方向信息，不声称本次实时抓取或各方向统一现行安排。", "originalSourceFiles": [{"path": str(p.relative_to(ROOT)), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()} for p in [ledger_path, compendium_path]], "excludedSources": excluded_sources, "questionMappings": mapping, "counts": {"sources": len(platform_sources), "questions": len(questions), "oral": len(questions) - len(written), "written": len(written), "categories": len({q["theme"] for q in questions})}}
(OUT / "import-ledger.json").write_text(json.dumps(record, ensure_ascii=False, indent=2) + "\n")
print(json.dumps(record["counts"], ensure_ascii=False))
