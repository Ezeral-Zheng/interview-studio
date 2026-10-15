"""Import safe evidence summaries and manually checked question-to-source mappings.

Run from this checkout; reads only the two existing research indexes. This writes
source fixtures, never modifies a live database and never calls a paid API.
"""
import json
from pathlib import Path

research_root = Path(__file__).resolve().parents[3]
app_root = Path(__file__).resolve().parents[1]

# These links are curated from the original reports. Keyword occurrence alone is
# insufficient: S08 explicitly skipped the intro; S22's 提问 is ambiguous.
references = {
    'afa': [['S01', 'S13'], ['S04', 'S19', 'S20', 'S21'],
            ['S02', 'S14', 'S18', 'S22', 'S25'], ['S03', 'S13', 'S21', 'S26'],
            ['S25'], ['S07', 'S09', 'S24', 'S25'],
            ['S01', 'S06', 'S09', 'S14', 'S20'], ['S13', 'S23']],
    'tle': [['A2'], ['A1', 'A2', 'A3', 'A4', 'A6'],
            ['A1', 'A4', 'A5', 'A6', 'A7'], ['A1', 'A3', 'A4', 'A6'],
            ['A2', 'A4', 'A5'], ['A2', 'A3', 'A6', 'A7'], ['A2'], ['A5']],
}
themes = [
    ('自我介绍', '请简要介绍一下你自己。', 'Please introduce yourself.', '以背景、关键经历和学习目标建立主线'),
    ('申请动机', '为什么申请这个项目？', 'Why do you want to study this programme?', '连接项目学习目标与已有经历'),
    ('经历', '请介绍一段相关的项目或实习经历。', 'Could you describe a relevant project or internship?', '说明个人职责、方法、结果与局限'),
    ('工具', '你实际使用过哪些工具或方法？', 'Which tools or methods have you used in practice?', '解释工具选择和实际操作'),
    ('团队', '你在团队项目中具体负责什么？', 'What was your own role in the group project?', '区分团队整体成果与个人职责，解释自己实际完成的行动'),
    ('职业规划', '你的职业规划是什么？', 'What are your career plans?', '区分近期路径和长期目标'),
    ('课程', '哪门课程与你的学习兴趣有关？', 'Which course interests you, and why?', '基于已核查课程信息表达匹配'),
    ('反问', '你有什么想问考官的问题？', 'Do you have any questions for us?', '围绕学习过程提出具体问题'),
]
configs = [
    ('afa', 'polyu-afa-research', '香港理工大学', 'MSc in Accounting and Finance Analytics', 'PolyU · AFA', ['港理工', '理大', '会计及金融分析', 'AFA'], '2026-10-12'),
    ('tle', 'hkust-tle-research', '香港科技大学', 'MSc in Technology Leadership and Entrepreneurship', 'HKUST · TLE', ['港科大', '科技领导与创业', 'TLE'], '2026-10-07'),
]
programmes = []
for programme_id, folder, school, name, short_name, aliases, date in configs:
    data = json.loads((research_root / folder / 'evidence-index.json').read_text())
    rows = data['sources'] if isinstance(data, dict) else data
    sources = [{
        'id': programme_id + '-' + str(row.get('source_id', row.get('reference'))),
        'title': row['title'],
        'url': row.get('canonical_url', row['url']).split('?')[0],
        'excerpt': row.get('summary', row.get('reported_questions', ''))[:240],
        'type': row.get('type', {'A': '自述亲历', 'B': '商业关联或转述', 'C': '补充参考'}.get(row.get('category'), '补充参考')),
        'publishedAt': row.get('published_date', ''),
    } for row in rows]
    for source in sources:
        if source['id'] == 'afa-S23':
            source['excerpt'] += '；原帖明确记录反问环节。'
    source_ids = {source['id'] for source in sources}
    questions = []
    for number, (theme, zh, en, intent) in enumerate(themes):
        ids = [programme_id + '-' + ref for ref in references[programme_id][number]]
        assert all(source_id in source_ids for source_id in ids)
        questions.append({'id': f'{programme_id}-q{number+1}', 'zh': zh, 'en': en,
                          'theme': theme, 'sourceIds': ids, 'intent': intent})
    summary = ('历史记录集中在申请动机、数据分析工具、实习与论文经历追问。准备时应讲清个人操作、财会基础与职业方向。来源为历史亲历自述，不代表本次安排。'
               if programme_id == 'afa' else
               '历史记录集中在技术或设计项目、产品与创业判断、Why TLE和团队职责。技术追问因人而异，优先准备自己实际完成的部分；亲历与商业关联来源分别标注。')
    programmes.append({'id': programme_id, 'school': school, 'name': name,
                       'shortName': short_name, 'aliases': aliases, 'status': 'ready',
                       'sourceCount': len(sources), 'questionCount': len(questions),
                       'summary': summary, 'updatedAt': date, 'version': 1,
                       'sources': sources, 'questions': questions})
(app_root / 'lib/seed.ts').write_text("import type { Programme } from './types';\nexport const seedProgrammes:Programme[]=" + json.dumps(programmes, ensure_ascii=False, indent=2) + ';\n')
