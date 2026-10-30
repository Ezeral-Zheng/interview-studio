/** Local browsing taxonomy supplied by the user; tags may overlap for joint programmes. */
export const programmeCategories = [
  {
    id: "engineering",
    label: "工科",
    subjects: [
      ["computing", "计算机"],
      ["electronics", "电子工程"],
      ["electrical", "电气工程"],
      ["engineering-management", "工程管理"],
      ["environmental-engineering", "环境工程"],
      ["mechanical", "机械工程"],
      ["industrial", "工业工程"],
      ["earth", "地球科学"],
      ["bioengineering", "生物工程"],
      ["materials", "材料"],
      ["energy", "能源"],
      ["civil", "土木工程"],
      ["food", "食品科学"],
      ["transport", "交通运输"],
      ["chemical-engineering", "化工"],
      ["aerospace", "航空工程"],
      ["marine", "海洋技术"],
      ["engineering-other", "其他工科"],
    ],
  },
  {
    id: "business",
    label: "商科",
    subjects: [
      ["economics", "经济"],
      ["finance", "金融"],
      ["management", "管理"],
      ["quant-finance", "金工金数"],
      ["accounting", "会计"],
      ["business-analytics", "商业分析"],
      ["marketing", "市场营销"],
      ["information-systems", "信息系统"],
      ["supply-chain", "供应链管理"],
      ["entrepreneurship", "创业与创新"],
      ["business-administration", "工商管理"],
      ["human-resources", "人力资源管理"],
      ["hospitality", "旅游酒店管理"],
      ["real-estate", "房地产"],
      ["business-other", "其他商科"],
    ],
  },
  {
    id: "science",
    label: "理科",
    subjects: [
      ["data-science", "数据科学"],
      ["mathematics", "数学"],
      ["biology", "生物"],
      ["physics", "物理"],
      ["chemistry", "化学"],
    ],
  },
  {
    id: "social",
    label: "社科",
    subjects: [
      ["education", "教育"],
      ["journalism", "新闻"],
      ["film", "影视"],
      ["media-communication", "媒体与传播"],
      ["new-media", "新媒体"],
      ["media-society", "媒介与社会"],
      ["science-communication", "科学传播"],
      ["strategic-communication", "策略传播"],
      ["media-industry", "媒体产业"],
      ["literature-culture", "文学文化研究"],
      ["chinese-literature", "中国文化与文学"],
      ["cultural-industries", "文化产业管理"],
      ["law", "法律"],
      ["language", "语言"],
      ["international-relations", "国际关系"],
      ["public-policy", "公共政策与事务"],
      ["sociology", "社会学与社工"],
      ["arts", "艺术"],
      ["medicine", "医学"],
      ["psychology", "心理学"],
      ["architecture", "建筑"],
      ["public-health", "公共卫生"],
      ["pharmacy", "药学"],
      ["history", "历史"],
      ["sport", "体育"],
      ["philosophy", "哲学"],
      ["social-other", "其他社科"],
    ],
  },
] as const;
export type ProgrammeCategoryId = (typeof programmeCategories)[number]["id"];
export type ProgrammeSubjectId =
  (typeof programmeCategories)[number]["subjects"][number][0];
export const subjectCategory = new Map<string, ProgrammeCategoryId>(
  programmeCategories.flatMap((c) =>
    c.subjects.map(([id]) => [id, c.id] as const),
  ),
);
// A specific subject takes precedence over a generic occurrence (e.g. chemical engineering vs chemistry).
const rules: [ProgrammeSubjectId, RegExp][] = [
  [
    "quant-finance",
    /financial (?:engineering|mathematics)|mathematical finance|quantitative finance|金融工程|金融数学|数理金融/i,
  ],
  [
    "business-analytics",
    /business analy|商业分析|商务分析|商业数据|analytics (?:and|&) management/i,
  ],
  ["accounting", /account(?:ing|ancy)|auditing|会计|审计/i],
  ["supply-chain", /supply.chain|logistics|供应链|物流管理/i],
  [
    "human-resources",
    /human resource|human capital|people management|人力资源/i,
  ],
  ["hospitality", /hospitality|tourism|hotel|leisure|酒店|旅游|会展/i],
  [
    "real-estate",
    /real estate|property (?:development|management|investment)|房地产/i,
  ],
  [
    "entrepreneurship",
    /entrepreneur|innovation (?:and|&) (?:enterprise|entrepreneur)|创业|创新管理|创新创业/i,
  ],
  [
    "marketing",
    /marketing|consumer (?:behavio|psychology)|brand management|市场营销|品牌管理/i,
  ],
  [
    "information-systems",
    /information (?:systems|management)|business information|信息系统|信息管理/i,
  ],
  ["business-administration", /\b[EM]*MBA\b|business administration|工商管理/i],
  ["economics", /economic|econometric|经济|计量经济/i],
  [
    "finance",
    /financ|fintech|banking|investment|actuari|金融|财务|银行|投资|精算/i,
  ],
  [
    "engineering-management",
    /engineering management|management (?:of|and) (?:engineering|technology)|technology management|工程管理|技术管理/i,
  ],
  [
    "management",
    /\bmanagement\b|leadership|organis?ation(?:al)? (?:studies|behavio)|管理|领导力/i,
  ],
  ["business-other", /\bbusiness\b|commerce|商贸|商务|商学|商业/i],
  [
    "aerospace",
    /aero(?:space|nautic)|astronaut|space (?:engineering|systems|technology)|航空|航天/i,
  ],
  [
    "chemical-engineering",
    /chemical (?:and .+ )?engineering|process engineering|化学工程|化工/i,
  ],
  [
    "bioengineering",
    /bio(?:medical|logical)? ?engineering|medical engineering|bioprocess|生物工程|生物医学工程/i,
  ],
  [
    "environmental-engineering",
    /environmental engineering|water (?:engineering|resources)|环境工程|水利|水务工程/i,
  ],
  [
    "engineering-management",
    /construction management|project management|项目管理|建筑管理/i,
  ],
  [
    "industrial",
    /industrial (?:engineering|systems)|operations research|运筹|工业工程|制造系统/i,
  ],
  ["electrical", /electrical|power (?:engineering|systems)|电气|电力/i],
  [
    "electronics",
    /electronic|microelectronic|semiconductor|telecommunicat|communication engineering|电子|微电子|半导体|通信工程/i,
  ],
  [
    "mechanical",
    /mechanical|mechatronic|robotic|manufactur|automotive|机械|机电|机器人|制造|汽车工程/i,
  ],
  [
    "civil",
    /civil engineering|structural engineering|geotechnic|土木|结构工程|岩土/i,
  ],
  ["transport", /transport|railway|railroad|交通|运输/i],
  [
    "marine",
    /marine|ocean(?:ography| engineering| technology)|naval|maritime|海洋|船舶/i,
  ],
  ["food", /food|nutrition|食品|营养/i],
  [
    "materials",
    /materials?|metallurg|polymer|nanotech|nanoscience|材料|冶金|高分子|纳米/i,
  ],
  [
    "energy",
    /energy|petroleum|renewable|nuclear engineering|能源|石油|可再生|核工程/i,
  ],
  [
    "earth",
    /earth|geolog|geophys|geograph|geoscien|geospatial|climate|meteorolog|atmospher|environment(?:al)? (?:science|studies)|ecolog|sustainab|地球|地质|地理|地学|气候|气象|环境科学|生态|可持续/i,
  ],
  [
    "computing",
    /comput(?:er|ing|ational)|informatics|software|cyber|artificial intelligence|machine learning|\bAI\b|information (?:technology|security)|计算机|计算|信息技术|软件|人工智能|机器学习|网络安全/i,
  ],
  ["engineering-other", /engineer|technolog|工程|技术/i],
  [
    "data-science",
    /data (?:science|analytics)|\banalytics\b|statistics|statistical|biostatistic|数据科学|数据分析|大数据|统计/i,
  ],
  ["mathematics", /mathemat|数学/i],
  [
    "public-health",
    /public health|epidemiolog|global health|population health|公共卫生|流行病|全球健康/i,
  ],
  ["pharmacy", /pharmac|drug|药学|药物|制药/i],
  [
    "medicine",
    /medicin|medical|clinical|dent(?:al|istry)|nurs(?:ing|e)|surgery|surgical|therap|rehabilitat|health(?:care| care)?|midwif|veterinar|optometr|radiolog|patholog|医学|临床|牙科|口腔|护理|康复|治疗|健康|兽医/i,
  ],
  [
    "psychology",
    /psycholog|psychotherap|psychiatr|counsell?ing|behavio(?:u)?ral science|neuroscien|cognitive|心理|精神|神经科学|认知/i,
  ],
  [
    "biology",
    /biolog|biochem|biotech|biomedi|bioscien|molecular|genetic|genom|microbi|botan|zoolog|life science|agricultur|forestr|plant|animal|conservation|生物|生化|生命科学|分子|遗传|基因|农业|林业|植物|动物/i,
  ],
  [
    "physics",
    /physic|astronom|astrophys|quantum|photon|optic|物理|天文|量子|光学/i,
  ],
  ["chemistry", /chemi(?:stry|cal)|化学/i],
  [
    "science-communication",
    /science communication|scientific communication|科学传播/i,
  ],
  [
    "strategic-communication",
    /strategic communication|public relations|advertising|策略传播|战略传播|公共关系|广告/i,
  ],
  [
    "media-society",
    /media (?:and|&) (?:society|social)|媒介与社会|媒体与社会/i,
  ],
  [
    "media-industry",
    /media (?:industr|management|business)|媒体产业|传媒管理/i,
  ],
  [
    "new-media",
    /new media|digital media|social media|新媒体|数字媒体|社交媒体/i,
  ],
  ["journalism", /journalis|新闻/i],
  [
    "film",
    /film|cinema|television|screen(?:writing| media| production)|animation|影视|电影|电视|动画/i,
  ],
  ["media-communication", /media|communication|传媒|传播|媒介/i],
  [
    "cultural-industries",
    /cultural (?:industr|management|policy)|arts management|文化产业|文化管理|艺术管理/i,
  ],
  [
    "chinese-literature",
    /chinese (?:literature|culture|studies)|sinolog|中国文化|中国文学|汉学|中国研究/i,
  ],
  [
    "education",
    /educat|teaching|pedagog|learning|curriculum|tesol|教育|教学|课程与|学习科学/i,
  ],
  ["law", /\blaw\b|legal|juris|\bLL[MB]\b|\bBCL\b|法律|法学/i],
  [
    "international-relations",
    /international (?:relations|affairs|development|studies)|global affairs|diplomacy|security studies|war studies|国际关系|国际事务|外交|国际发展/i,
  ],
  [
    "public-policy",
    /public (?:policy|administration|affairs|management)|governance|politic|government|公共政策|公共管理|公共事务|政治|治理/i,
  ],
  [
    "sociology",
    /sociolog|social (?:work|science|policy|research|studies)|anthropolog|criminolog|social justice|社会学|社会工作|社会政策|社会科学|人类学|犯罪学/i,
  ],
  [
    "architecture",
    /architect|urban|planning|landscape|built environment|建筑|城市|城乡|规划|景观/i,
  ],
  [
    "language",
    /linguist|language|translation|interpreting|applied english|语(?:言|文)|翻译|口译|英语|法语|德语|日语|西班牙语/i,
  ],
  [
    "literature-culture",
    /literat|cultur|humanit|creative writing|english|comparative studies|文学|文化|人文|创意写作/i,
  ],
  [
    "arts",
    /\barts?\b|design|music|theat(?:er|re)|perform|dance|visual|fashion|curat|craft|美术|艺术|设计|音乐|戏剧|表演|舞蹈|时尚|策展/i,
  ],
  [
    "history",
    /histor|archaeolog|heritage|medieval|classics|antiqu|palaeo|历史|考古|遗产|古典/i,
  ],
  ["sport", /sport|exercise|kinesiolog|physical education|体育|运动/i],
  [
    "philosophy",
    /philosoph|ethic|religio|theolog|divinity|buddhi|islam|哲学|伦理|宗教|神学|佛学/i,
  ],
  [
    "social-other",
    /area studies|gender|women|asian studies|african studies|american studies|european studies|japan(?:ese)? studies|korean studies|middle east|latin america|sexuality|development studies|liberal studies|区域研究|性别|妇女|亚洲研究|美国研究|发展研究/i,
  ],
];
// Common programme names also appear in French, German, Spanish and Portuguese catalogues.
rules.push(
  [
    "economics",
    /economi|economia|volkswirtschaft|wirtschaftswissenschaft|экономик/i,
  ],
  ["finance", /finanz|financ|insurance|insuranc|финанс/i],
  ["accounting", /contabili|auditoria|comptabili|отчетность/i],
  ["management", /gestion|gestao|betriebswirtschaft|менеджмент|управлен/i],
  ["marketing", /маркетинг/i],
  ["business-other", /comercio|negocios|бизнес/i],
  [
    "entrepreneurship",
    /venture creation|enterprise creation|innovacion|innovation|innovacao|инноваци/i,
  ],
  [
    "computing",
    /informatik|informatiq|informatica|inteligencia artificial|intelligence artificielle|information network|embedded systems|internet of things|blockchain|计算科学|信息网络|嵌入式|区块链/i,
  ],
  ["electrical", /electric systems|elektrotech|electrotech/i],
  [
    "mechanical",
    /mecani|mechanics|automation|process control|maintenance and reliability|vehicle|机理|自动化|力学/i,
  ],
  [
    "chemical-engineering",
    /ingenieria quimica|genie chimique|catalysis|catalyse|industrial catalysis/i,
  ],
  [
    "engineering-other",
    /ingenier|ingenieur|genie |tecnologi|techniques|instrumentation|measurement|packaging|instrument|精密|测量|仪器/i,
  ],
  [
    "earth",
    /geosystem|hydrocarbon|reservoir|environment|climatic|geologi|geografi|hydrolog|hidrolog|mineral|geowissenschaft|环境|地理/i,
  ],
  ["energy", /energia|energet|flow assurance|nuclear science/i],
  ["food", /alimentari|nutricion|nutricao|lebensmittel/i],
  ["civil", /infrastructure|bauingenieur/i],
  ["transport", /mobility|mobilite|交通/i],
  [
    "data-science",
    /data analysis|social scientific data|biostatis|statisti|estadisti|bioestadisti|ciencia de datos|datenwissenschaft/i,
  ],
  [
    "mathematics",
    /matematic|mathe.?matics|model(?:l)?ing and simulation|建模|仿真/i,
  ],
  [
    "biology",
    /biodivers|bioimaging|immunolog|physiolog|entomolog|fisheries|wildlife|forest|agronom|crop|soil science|human evolution|evolucion humana|immunologie|inmunolog|biotecnolog|biotechnolog|biologi|bioquim|botanic|agrar|生理|免疫|昆虫|水产/i,
  ],
  [
    "physics",
    /fisica|physik|physique|acoustic|sound and vibration|space studies|nuclear science|complex adaptive systems|astrofisic/i,
  ],
  ["chemistry", /quimic|chimie|chemie/i],
  [
    "psychology",
    /psicolog|ed psych|applied behavio|autism|affective disorder|addiction|brain and mind|behaviour and|mental|gerontolog|心理|老年学|成瘾/i,
  ],
  [
    "medicine",
    /cancer|oncolog|dermatolog|disease|infection|palliative|audiolog|toxicolog|hygiene|allerg|ophthalm|ortho(?:don|paed|ped)|endodont|periodont|prosthodont|oral science|obstetric|geriatric|anatom|biomedicin|odontolog|logopedic|sante|salud|sanitario|视光|听力|疾病|肿瘤|癌症|临终/i,
  ],
  [
    "public-health",
    /\bMPH\b|higiene|sante publique|salud publica|saude publica/i,
  ],
  ["pharmacy", /farmac|pharmaz|toxicol/i],
  [
    "education",
    /\b(?:EdM|MEd|MAT)\b|teacher|student affairs|child(?:hood)? development|childhood|deaf studies|educaci|educacao|enseignement|aprendiz|profesor|lehramt|erziehungs|padagog|pedagog|formacion del profesorado|desarrollo y del aprendizaje/i,
  ],
  [
    "law",
    /laws|arbitration|dispute resolution|regulatory compliance|derecho|droit|recht|abogacia|crimin|criminal justice|human rights|法學|法学/i,
  ],
  [
    "international-relations",
    /national security|security and|strategic studies|defen[cs]e|peace and conflict|global securit|global development|international security|relaciones internacionales|relations internationales|策略研究/i,
  ],
  [
    "public-policy",
    /global policy|national development|global risk|\bMPA\b|public administration|politic|gobierno|govern|politique|policy|政治/i,
  ],
  [
    "sociology",
    /social|soziolog|antropolog|family|human development|youth development|labou?r|workers|community service|comunitari|sociedad|societe|sociaal|социальн|社会/i,
  ],
  [
    "social-other",
    /regional studies|diaspora|africana|indigenous|jewish|judaic|oriental|global studies|globalization|global thought|pacific studies|pacific development|eastern studies|asian and pacific|southeast asia|malay studies|latino|nationalism|estudios .*america|estudios .*genero|lgbt|negotiation|conflict resolution|interdisciplinary|individualized|interdisciplin|area studies|liberal studies|african|american studies|development studies|地域|区域|研究训练/i,
  ],
  [
    "language",
    /french|german|italian|spanish|portuguese|russian|slavic|hebrew|greek|latin language|scandinavian|nordic|dutch|danish|norwegian|swedish|korean|japanese|chinese language|lengua|langue|sprach|linguist|anglist|germanist|romanist|filolog|philolog|frances|espanol|neerland|nederlands/i,
  ],
  [
    "literature-culture",
    /literary|writing|poetry|prose|rhetoric|editorial|publishing|escritura|literari|lettres|litter|kultur|escritura|creacion literaria/i,
  ],
  [
    "arts",
    /photograph|composition|conducting|painting|sculpture|directing|playwriting|acting|costume|museum|preservation|technical production|audio science|branded content|virtual production|user experience|\b(?:MFA|MM|MMus|MDes)\b|dise[nñ]o|dibujo|grafica|kunst|musique|musica|arte |estetica/i,
  ],
  [
    "film",
    /moving image|screen and stage|cinemat|audiovisual|produccion artistica/i,
  ],
  ["media-communication", /comunicaci|comunicac|kommunikat|science writing/i],
  [
    "history",
    /classical studies|greek and roman|classiques|histoire|geschichte|histor|arqueolog|archiv|antigu|antike|mittelalter/i,
  ],
  [
    "philosophy",
    /filosof|filozof|teolog|etica|ethik|religion|epistemolog|wissenschaf.*philosoph/i,
  ],
  [
    "architecture",
    /human settlements|urban|ciudad|arquitect|architektur|stads|byplan/i,
  ],
  ["sport", /athletic|deport|sport|体育/i],
);
rules.push(
  [
    "information-systems",
    /information (?:and knowledge|& knowledge|studies)|信息研究|信息与知识/i,
  ],
  [
    "computing",
    /information science|informationstechn|computerwetenschap|computacional|ciberseguridad|human ict|digital transformation|symbolic systems|neural systems|systems (?:and|&) control|autonomous systems|smart industr|internet de las cosas|信息科学|智能产业|数字化转型/i,
  ],
  ["materials", /fiber|fibre|materia|stoff/i],
  [
    "earth",
    /geomatic|geodes|geoinform|cartograph|natural resources|recursos naturales|critical resources|planetary science|ecosistem|disaster|geowetenschap|earth system/i,
  ],
  ["electrical", /power network/i],
  ["environmental-engineering", /water treatment|desalination/i],
  ["mechanical", /construccion|building systems/i],
  [
    "architecture",
    /housing|raumentwicklung|asentamientos|construccion|building/i,
  ],
  [
    "management",
    /managing|research administration|administracion|administracao|organisation|organization|service science/i,
  ],
  [
    "business-administration",
    /administracion de empresas|administracao de empresas/i,
  ],
  ["marketing", /mercadotecnia|consumer science/i],
  ["business-other", /agribusiness|industrial distribution/i],
  [
    "law",
    /advocacy|intellectual property|regulatory science|verzekering|aansprakelijkheid/i,
  ],
  ["education", /didactic|program evaluation|deaf|ense[nñ]an|lehren/i],
  [
    "public-policy",
    /public service|intelligence analysis|politiek|beleid|политик/i,
  ],
  [
    "social-other",
    /development practice|european|mediterranean|arabic|iranian|semitic|focus on|global east asia|futures studies|studies of ancient texts|hispanic|china studies|brazilian|brasil|christian|national models/i,
  ],
  [
    "psychology",
    /neuro|communicative.*disorder|behaviou?r|coaching|cognitive|logoped/i,
  ],
  [
    "biology",
    /biosystem|protein|synthetic cell|agrosystem|biomodulation|poultry|virolog|matter to life|vegeta|fisiolog|neurobiol|生命问题/i,
  ],
  [
    "mathematics",
    /arithmet|geometr|optimi[sz]|analyse.*simulation|analyse.*modelisation/i,
  ],
  [
    "medicine",
    /forensic|enfermer|paliativ|vision|anaesth|cardiolog|endocrin|diabet|metaboli|gastroenterolog|haematolog|hematolog|hepatolog|nephrolog|respiratory|rheumatolog|urolog|genitourin|imaging|gerontolog/i,
  ],
  [
    "arts",
    /\bartes\b|teatro|teatrales|five.year bm|humanistic|humanidades|humanistisch/i,
  ],
  ["language", /traducc|traduct|\blatin\b/i],
  ["history", /clasic|classical|paleont|古典/i],
  ["sociology", /trabajo|empleo|industrial relations|labour|labor studies/i],
  ["science-communication", /public awareness of science|science writing/i],
);
rules.push(
  ["accounting", /taxation|tributaci|fiscal|tax law/i],
  ["finance", /commodity trading|global markets/i],
  ["economics", /\beconomy\b|economie|economisch/i],
  ["marketing", /retailing/i],
  [
    "information-systems",
    /information system|systemes d.information|miage|informatie/i,
  ],
  ["data-science", /explotacion de datos|data intensive/i],
  ["computing", /computacion|numerique/i],
  ["engineering-other", /product development|产品开发/i],
  [
    "earth",
    /ambiental|ambiente|silvestres|suelos|mineria|surveying|arctic|polar studies|anthropocene|developpement durable/i,
  ],
  ["biology", /agropecuari|parasitolog|sciences du vivant/i],
  ["food", /alimentos/i],
  ["psychology", /cognitiv|envejecimiento/i],
  [
    "medicine",
    /terapia|radiation|craniofacial|geneeskunde|tandheelkunde|humanmedizin|zahnmedizin|pflegewissenschaft/i,
  ],
  ["physics", /accelerator|laser|nuclei|particles|cosmolog/i],
  ["sport", /movimiento humano|motricite/i],
  [
    "international-relations",
    /cooperacion internacional|estudios internacionales|affaires internationales|peace studies|conflict transformation/i,
  ],
  [
    "social-other",
    /estudios.*asia|etudes asiatiques|asean studies|feminist|geschlechter|demograph|migration|kurdish|palestine|indian studies|folklore|changing societies/i,
  ],
  ["sociology", /societies/i],
  ["architecture", /habitat residencial/i],
  ["cultural-industries", /creative industries|创意产业/i],
  ["literature-culture", /\bletras\b/i],
  [
    "philosophy",
    /shariah|hadith|da.wah|judaism|judische|logic|occult|传教|教法/i,
  ],
  [
    "history",
    /assyriolog|egyptolog|agyptolog|archaolog|geschiedenis|anglo.saxon|norse and celtic/i,
  ],
  ["education", /programme evaluation|onderwijswetenschappen|fachdidaktik/i],
  [
    "language",
    /englisch|franzosistik|grazistik|hispanistik|latinistik|nordistik|slavistik|midden.oostenstudies/i,
  ],
  ["media-communication", /medienwissenschaft/i],
  ["arts", /musikwissenschaft/i],
);
const generic = new Set<ProgrammeSubjectId>([
  "management",
  "business-other",
  "engineering-other",
  "media-communication",
  "social-other",
]);
export function classifyProgramme(
  name: string,
  nameZh = "",
  hint = "",
): ProgrammeSubjectId[] {
  // Degree names are not subjects: Master of Arts in Finance must not be tagged as Art.
  const text = `${name} ${nameZh}`
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u00ad]/g, "")
    .replace(
      /\bmaster(?:s|['’]s)?\s+(?:of\s+)?(?:science|arts|philosophy|research|studies)\s*(?:in\s+)?/gi,
      " ",
    );
  const matches = rules.filter(([, re]) => re.test(text)).map(([id]) => id);
  const specific = matches.filter((id) => !generic.has(id));
  let tags = specific.length ? specific : matches;
  const without = (ids: ProgrammeSubjectId[]) => {
    tags = tags.filter((id) => !ids.includes(id));
  };
  if (tags.includes("computing") || tags.includes("bioengineering"))
    without(["mechanical"]);
  if (tags.includes("quant-finance")) without(["finance", "mathematics"]);
  if (tags.includes("business-analytics")) without(["data-science"]);
  if (tags.includes("chemical-engineering")) without(["chemistry"]);
  if (tags.includes("bioengineering")) without(["biology", "medicine"]);
  if (tags.includes("electrical") || tags.includes("electronics"))
    without(["physics"]);
  if (tags.includes("pharmacy")) without(["medicine"]);
  if (tags.includes("public-health")) without(["medicine"]);
  if (tags.includes("science-communication")) without(["literature-culture"]);
  if (tags.includes("business-administration")) without(["management"]);
  if (tags.includes("sport")) without(["physics", "education"]);
  if (tags.includes("cultural-industries"))
    without(["literature-culture", "arts"]);
  if (tags.includes("chinese-literature")) without(["literature-culture"]);
  if (
    tags.includes("science-communication") ||
    tags.includes("strategic-communication") ||
    tags.includes("new-media") ||
    tags.includes("media-industry") ||
    tags.includes("media-society")
  )
    without(["media-communication"]);
  // Use department/discipline only when the actual programme title cannot identify a subject.
  if (!tags.length && hint) tags = classifyProgramme(hint);
  return [...new Set(tags)];
}
export function matchesProgrammeSubjects(
  tags: readonly ProgrammeSubjectId[],
  category: ProgrammeCategoryId | "",
  subjects: readonly ProgrammeSubjectId[] = [],
) {
  if (!category) return true;
  return tags.some(
    (tag) =>
      subjectCategory.get(tag) === category &&
      (!subjects.length || subjects.includes(tag)),
  );
}
