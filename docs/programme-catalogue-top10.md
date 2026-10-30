# QS 前10院校硕士专业清单

抓取日期：2026-10-17。依据 [QS World University Rankings 2027](https://www.topuniversities.com/qs-top-uni-wur) 的前10名院校，共整理 **1629 个硕士专业及方向选项**，已更新本地用户端。

范围包括授课型、研究型和正式职业/继续教育硕士；排除本科连读、博士、证书和纯文凭。数量为可选项目/方向/正式学位路线，不等同于独立学位数量。

| QS排名 | 学校 | 选项数 | 官方目录 |
| ---: | --- | ---: | --- |
| 1 | 麻省理工学院 | 47 | [目录](<https://oge.mit.edu/graduate-admissions/programs/masters-degrees/>) |
| 2 | 帝国理工学院 | 165 | [目录](<https://www.imperial.ac.uk/study/courses/?courseType=postgraduate+taught>) |
| 2 | 斯坦福大学 | 60 | [目录](<https://gradadmissions.stanford.edu/explore-programs>) |
| 4 | 牛津大学 | 248 | [目录](<https://www.ox.ac.uk/admissions/graduate/courses/departments>) |
| 5 | 哈佛大学 | 91 | [目录](<https://www.harvard.edu/programs/?degree_levels=graduate>) |
| 6 | 剑桥大学 | 221 | [目录](<https://www.postgraduate.study.cam.ac.uk/courses>) |
| 7 | 加州理工学院 | 3 | [目录](<https://gradoffice.caltech.edu/admissions/faq-applicants>) |
| 8 | 苏黎世联邦理工学院 | 69 | [目录](<https://ethz.ch/en/studies/master/degree-programmes.html>) |
| 8 | 伦敦大学学院 | 554 | [目录](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses>) |
| 10 | 新加坡国立大学 | 171 | [目录](<https://study.nus.edu.sg/programme>) |

## 范围与核对方式

- MIT：完整读取 OGE 30 行项目/院系列表及学位详情；加入实际硕士学位和正式双学位，限制资格单独注明。
- 帝国理工：全部14页、166条目录卡片，排除1个 PG Dip，保留165个硕士选项。
- 斯坦福：读取官方申请目录46个条目，并补专业学院和具体教育项目；内部/联合资格在记录中注明。
- 牛津：核对全部55个院系目录及 Saïd 单独申请项目。BCL、BPhil 属官网明确的硕士级资格，按学位级别保留，未按 Bachelor 字面误删。
- 哈佛：9页134个 graduate topics、80个含硕士学位的详情页及95个 master blocks，并与 GSAS 学位筛选交叉核对；排除暂停招生和医学博士混合路径。
- 剑桥：全部24页359个各层次课程，其中221个按官网分类为硕士；PGCE/PACES限制和本轮关闭等信息单独保留。
- Caltech：招生办公室 FAQ 明确仅3个可直接申请的 terminal MS，其他博士途中授予的 MS 不当作独立招生项目。
- ETH：51个常规 MSc/MA 学位选项和18个 MAS/EMBA；核对68个项目详情页。已停招 Micro and Nanosystems 排除；继续教育项目入学条件另记。
- UCL：全部35页698张课程卡片，保留501个硕士主项目和53个官方命名方向。12项新年度详情 Coming soon：以当年目录确认存在，详情保留对应往年官网链接，逐项标记年份差异。
- NUS：官方公开列表一次返回全部247个研究生项目，网站总数独立核对；硕士171个，包含授课型136、研究型35，全部有项目官网链接。

覆盖“目录”表示已遍历注明的官方来源，不保证所有新开、停招、内部路径及当年招生资格永远不变。申请限制是资料记录，不替代各项目最新招生说明。

## 文件

- [完整CSV](../data/programme-catalogues/qs-top10.csv)：可用 Excel 打开。
- [合并JSON](../data/programme-catalogues/qs-top10.json)：包含来源、覆盖范围和核查信息。
- [逐校JSON目录](../data/programme-catalogues/qs-top10/)：每校单独保存。

更新命令：

```sh
node --import ./tests/register.mjs --experimental-strip-types scripts/import-programme-catalogue.mjs --replace-schools data/programme-catalogues/qs-top10.json
```

只替换这10所学校的专业；其余192所学校的全部记录已逐条确认保持一致。

## 各校项目明细

### 麻省理工学院 · Massachusetts Institute of Technology (MIT)

[官网目录](<https://oge.mit.edu/graduate-admissions/programs/masters-degrees/>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Leaders for Global Operations (MBA / SM Dual Degree) | [官网](<https://oge.mit.edu/programs/leaders-for-global-operations/>) | MBA 与工程学 SM 双学位，一份联合申请。 |
| Master in City Planning (MCP) | [官网](<https://oge.mit.edu/programs/urban-studies-and-planning/>) |  |
| Master in Sustainability Studies and Urban Planning (SM) | [官网](<https://oge.mit.edu/programs/urban-studies-and-planning/>) | 特殊录取的中期职业硕士：要求杰出专业实践、明确论文计划及已确定导师的推荐/支持。 |
| Master of Applied Science in Data, Economics, and Design of Policy | [官网](<https://oge.mit.edu/programs/data-economics-and-development-policy/>) | 须先完成 MITx MicroMasters in Data, Economics, and Design of Policy。 |
| Master of Applied Science in Music Technology and Computation (MASc) | [官网](<https://oge.mit.edu/programs/music-technology-and-computation/>) |  |
| Master of Applied Science in Supply Chain Management (Blended) | [官网](<https://oge.mit.edu/programs/supply-chain-management-blended/>) | 须先完成 MITx MicroMasters in Supply Chain Management；该选项为硕士项目，非 MicroMasters 证书。 |
| Master of Applied Science in Supply Chain Management (Residential) | [官网](<https://oge.mit.edu/programs/supply-chain-management-residential/>) |  |
| Master of Architecture (MArch) | [官网](<https://oge.mit.edu/programs/architecture/>) |  |
| Master of Business Analytics (MBAn) | [官网](<https://oge.mit.edu/programs/mit-sloan-master-of-business-analytics/>) |  |
| Master of Engineering in Civil and Environmental Engineering (MEng) | [官网](<https://oge.mit.edu/programs/civil-and-environmental-engineering/>) |  |
| Master of Engineering in Manufacturing (MEng) | [官网](<https://oge.mit.edu/programs/mechanical-engineering/>) |  |
| Master of Engineering in Supply Chain Management (Blended) | [官网](<https://oge.mit.edu/programs/supply-chain-management-blended/>) | 须先完成 MITx MicroMasters in Supply Chain Management；该选项为硕士项目，非 MicroMasters 证书。 |
| Master of Engineering in Supply Chain Management (Residential) | [官网](<https://oge.mit.edu/programs/supply-chain-management-residential/>) |  |
| Master of Finance (MFin) | [官网](<https://oge.mit.edu/programs/mit-sloan-master-of-finance/>) |  |
| Master of Science in Aeronautics and Astronautics (SM) | [官网](<https://oge.mit.edu/programs/aeronautics-and-astronautics/>) |  |
| Master of Science in Architecture Studies (SMArchS) | [官网](<https://oge.mit.edu/programs/architecture/>) |  |
| Master of Science in Art, Culture and Technology (SMACT) | [官网](<https://oge.mit.edu/programs/architecture/>) |  |
| Master of Science in Atmospheric Science (SM) | [官网](<https://oge.mit.edu/programs/earth-atmospheric-and-planetary-sciences/>) |  |
| Master of Science in Building Technology (SMBT) | [官网](<https://oge.mit.edu/programs/architecture/>) |  |
| Master of Science in Chemical Engineering Practice (MSCEP) | [官网](<https://oge.mit.edu/programs/chemical-engineering/>) |  |
| Master of Science in Civil and Environmental Engineering (SM) | [官网](<https://oge.mit.edu/programs/civil-and-environmental-engineering/>) |  |
| Master of Science in Climate Physics and Chemistry (SM) | [官网](<https://oge.mit.edu/programs/earth-atmospheric-and-planetary-sciences/>) |  |
| Master of Science in Earth and Planetary Sciences (SM) | [官网](<https://oge.mit.edu/programs/earth-atmospheric-and-planetary-sciences/>) |  |
| Master of Science in Engineering and Management (SM) | [官网](<https://oge.mit.edu/programs/system-design-and-management/>) | 须有工程/科学/技术本科学位及至少五年技术工作经验，或相关硕士及至少三年工作经验；经验须包含领导职责。 |
| Master of Science in Management Studies (MSMS) | [官网](<https://oge.mit.edu/programs/mit-sloan-master-of-science-in-management-studies/>) | 面向认可合作院校或指定项目的学生/校友；需核对官网合作项目资格。 |
| Master of Science in Materials Science and Engineering (SM) | [官网](<https://oge.mit.edu/programs/materials-science-and-engineering/>) |  |
| Master of Science in Mechanical Engineering (SM) | [官网](<https://oge.mit.edu/programs/mechanical-engineering/>) |  |
| Master of Science in Media Arts and Sciences (SM) | [官网](<https://oge.mit.edu/programs/media-arts-and-sciences/>) |  |
| Master of Science in Music Technology and Computation (SM) | [官网](<https://oge.mit.edu/programs/music-technology-and-computation/>) | 2027 年秋季 SM 仅接受 MIT 在读本科生申请；MASc 为另一学位路径。 |
| Master of Science in Naval Architecture and Marine Engineering (SM) | [官网](<https://oge.mit.edu/programs/mechanical-engineering/>) |  |
| Master of Science in Nuclear Science and Engineering (SM) | [官网](<https://oge.mit.edu/programs/nuclear-science-and-engineering/>) |  |
| Master of Science in Ocean Engineering (SM) | [官网](<https://oge.mit.edu/programs/mechanical-engineering/>) |  |
| Master of Science in Oceanographic Engineering (SM) | [官网](<https://oge.mit.edu/programs/mechanical-engineering/>) |  |
| Master of Science in Operations Research (SM) | [官网](<https://oge.mit.edu/programs/operations-research-center/>) |  |
| Master of Science in Political Science (SM) | [官网](<https://oge.mit.edu/programs/political-science/>) |  |
| Master of Science in Real Estate Development (SM) | [官网](<https://oge.mit.edu/programs/center-for-real-estate/>) |  |
| Master of Science in Science Writing (SM) | [官网](<https://oge.mit.edu/programs/science-writing/>) |  |
| Master of Science in Technology and Policy (SM) | [官网](<https://oge.mit.edu/programs/technology-and-policy-program/>) |  |
| Master of Science in Transportation (MST) | [官网](<https://oge.mit.edu/programs/transportation/>) |  |
| MIT Sloan Evening MBA Program | [官网](<https://oge.mit.edu/programs/mit-sloan-evening-mba-program/>) |  |
| MIT Sloan Executive MBA Program | [官网](<https://oge.mit.edu/programs/mit-sloan-executive-mba-program/>) | 面向有至少十年工作经验的中期职业管理者。 |
| MIT Sloan Fellows MBA Program | [官网](<https://oge.mit.edu/programs/mit-sloan-fellows-mba-program/>) | 面向已有本科学位、至少十年相关全职工作经验的职业人士。 |
| MIT Sloan MBA Program | [官网](<https://oge.mit.edu/programs/mit-sloan-mba-program/>) |  |
| MIT-WHOI Joint Program (SM for U.S. Naval Officers) | [官网](<https://oge.mit.edu/programs/mit-whoi-joint-program-in-oceanography-applied-ocean-science-and-engineering/>) | 该 SM 申请路径限定美国海军军官，夏季入学；非一般独立硕士申请。 |
| Simultaneous Master’s Degrees in Architecture and City Planning (MArch/MCP or SMArchS/MCP) | [官网](<https://oge.mit.edu/programs/architecture/>) | 联合/同时修读两个硕士的路径；须满足两项目录取与学位要求。 |
| Simultaneous Master’s Degrees in City Planning and Real Estate Development (MCP/RED) | [官网](<https://oge.mit.edu/programs/urban-studies-and-planning/>) | 联合/同时修读两个硕士的路径；须满足两项目录取与学位要求。 |
| Simultaneous Master’s Degrees in City Planning and Transportation (MCP/MST) | [官网](<https://oge.mit.edu/programs/urban-studies-and-planning/>) | 联合/同时修读两个硕士的路径；须满足两项目录取与学位要求。 |

### 帝国理工学院 · Imperial College London

[官网目录](<https://www.imperial.ac.uk/study/courses/?courseType=postgraduate+taught>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Advanced Aeronautical Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-aeronautical-engineering/>) |  |
| Advanced Chemical Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-chemical-engineering/>) |  |
| Advanced Chemical Engineering with Biotechnology MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/chemical-engineering-biotechnology/>) |  |
| Advanced Computational Methods for Aeronautics, Flow Management and Fluid-Structure Interaction MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computational-methods/>) |  |
| Advanced Computing MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-computing/>) |  |
| Advanced Materials for Sustainable Infrastructure MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-materials-sustainable-infrastructure/>) |  |
| Advanced Materials Science and Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-materials/>) |  |
| Advanced Mechanical Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-mechanical-engineering/>) |  |
| Advanced Molecular Synthesis MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-synthesis/>) |  |
| Advanced Structural Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/advanced-structural-engineering/>) |  |
| Advanced Structural Engineering with Data Science MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/structural-engineering-data-science/>) |  |
| Aerospace Sciences MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/aerospace-sciences/>) |  |
| AI, Economics and Policy MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/ai-economics-policy/>) |  |
| Alternative Protein MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/alternative-protein/>) |  |
| Analogue and Digital Integrated Circuit Design MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/analogue-digital-circuit-design/>) |  |
| Applied Biosciences and Biotechnology MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biosciences-biotechnology/>) |  |
| Applied Computational Science and Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/applied-computational-science/>) |  |
| Applied Machine Learning MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/applied-machine-learning/>) |  |
| Applied Mathematics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/applied-mathematics/>) |  |
| Applied Multiomics in Biomedicine MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/applied-multiomics-biomedicine/>) |  |
| Artificial Intelligence and Machine Learning MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/artificial-intelligence-machine-learning/>) |  |
| Artificial Intelligence Applications and Innovation MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/applications-innovation/>) |  |
| Artificial Intelligence MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/artificial-intelligence/>) |  |
| Biodiversity, Carbon and Nature-based Solutions MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/nature-based-solutions/>) |  |
| Bioengineering MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/bioengineering-mres/>) |  |
| Bioinformatics and Theoretical Systems Biology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/bioinformatics/>) |  |
| Biomedical Engineering (Biomaterials) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-engineering-biomaterials/>) |  |
| Biomedical Engineering (Biomechanics and Mechanobiology) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-engineering-biomechanics/>) |  |
| Biomedical Engineering (Computational Bioengineering) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-engineering-computational/>) |  |
| Biomedical Engineering (Medical Physics) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-engineering-medical/>) |  |
| Biomedical Engineering (Neurotechnology) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-engineering-neurotechnology/>) |  |
| Biomedical Research (Bacterial Pathogenesis and Infection) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/bacterial-pathogenesis-infection/>) |  |
| Biomedical Research (Data Science) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/data-science/>) |  |
| Biomedical Research (Epidemiology, Evolution and Control of Infectious Diseases) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/epidemiology-evolution-control-infectious-diseases/>) |  |
| Biomedical Research (General Biomedical Research) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biomedical-research/>) |  |
| Biomedical Research (Microbiome in Health and Disease) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/microbiome-health-disease/>) |  |
| Biomedical Research (Molecular Basis of Human Disease) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-basis-of-human-disease/>) |  |
| Biomedical Research (Respiratory and Cardiovascular Science) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/respiratory-cardiovascular-science/>) |  |
| Bioscience Futures: Communication, Innovation and Entrepreneurship MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/bioscience-futures/>) |  |
| Biosystematics MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/biosystematics/>) |  |
| Business Analytics and AI MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/business-analytics/>) |  |
| Business MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/business-mres/>) |  |
| Cancer Biology (Cancer Informatics) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cancer-informatics/>) |  |
| Cancer Biology (Cancer Innovation) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cancer-innovation/>) |  |
| Cancer Biology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cancer-biology/>) |  |
| Cancer Technology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cancer-technology/>) |  |
| Cardiovascular and Respiratory Healthcare (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cardiovascular-healthcare/>) |  |
| Catalysis: Chemistry and Engineering MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/catalysis/>) |  |
| Chemical Biology and Bio-Entrepreneurship MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/chemical-biology/>) |  |
| Cleantech Innovation MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/cleantech-innovation/>) |  |
| Climate Change, Management and Finance MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/climate-change-management-finance/>) |  |
| Clinical Research (Diabetes and Obesity) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/diabetes-obesity/>) |  |
| Clinical Research (Human Nutrition) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/human-nutrition/>) |  |
| Clinical Research (Multiple Long-Term Conditions) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/multiple-long-term-conditions/>) |  |
| Clinical Research (Translational Medicine) MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/clinical-research/>) |  |
| Communications and Signal Processing MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/communications-signal-processing/>) |  |
| Composites – the Science, Technology and Engineering Application of Advanced Composites MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/composites/>) |  |
| Computational Biomedicine (Computational Brain Sciences) (Online) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computational-biomedicine-brain-sciences/>) |  |
| Computational Biomedicine (Computational Genomics) (Online) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computational-biomedicine-genomics/>) |  |
| Computational Ecology and Evolution MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computational-methods-ecology-evolution-msc/>) |  |
| Computing (Artificial Intelligence and Machine Learning) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computing-artificial-intelligence-msc/>) |  |
| Computing (Security and Reliability) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computing-security-reliability-msc/>) |  |
| Computing (Software Engineering) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computing-software-engineering-msc/>) |  |
| Computing (Visual Computing and Robotics) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computing-visual-computing-robotics-msc/>) |  |
| Computing MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/computing/>) |  |
| Conservation Science and Practice MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/conservation-science-practice/>) |  |
| Control, Robotics and Optimisation MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/control-optimisation/>) |  |
| Design Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/design-engineering-msc/>) |  |
| Design Engineering Research MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/design-engineering-mres/>) |  |
| Design with Behaviour Science MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/design-behaviour/>) |  |
| Digital Chemistry with AI and Automation (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/digital-chemistry/>) |  |
| Drug Discovery and Development MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/drug-discovery-development/>) |  |
| Earthquake Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/earthquake-engineering/>) |  |
| Ecology, Evolution and Conservation MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/ecology-evolution-conservation-research/>) |  |
| Ecology, Evolution and Conservation MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/ecology-evolution-conservation/>) |  |
| Ecology, Evolution and Conservation with AI Methods MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/ecology-evolution-conservation-research-ai-methods/>) |  |
| Ecology, Evolution and Conservation with AI Methods MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/ecology-evolution-conservation-ai-methods/>) |  |
| Economics and Strategy for Business MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/economics-strategy-business/>) |  |
| Engineering Fluid Mechanics for the Offshore, Coastal and Built Environments MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/fluid-mechanics/>) |  |
| Engineering for Biomedicine MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/engineering-biomedicine/>) |  |
| Environmental Data Science and Machine Learning MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/environmental-data-science-machine-learning/>) |  |
| Environmental Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/environmental-engineering/>) |  |
| Environmental Engineering with Data Science MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/environmental-engineering-data-science/>) |  |
| Epidemiology (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/epidemiology/>) |  |
| Executive MBA | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/executive-mba/>) |  |
| Experimental Biomolecular Sciences (MRes) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/experimental-biomolecular-sciences/>) |  |
| Experimental Neuroscience MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/experimental-neuroscience/>) |  |
| Finance and Accounting MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/finance-accounting/>) |  |
| Finance MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/finance/>) |  |
| Financial Technology MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/financial-technology/>) |  |
| Full-Time MBA | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/full-time-mba/>) |  |
| Future Power Networks MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/future-power-networks/>) |  |
| Genes, Drugs and Stem Cells – Novel Therapies (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/genes-drugs-stem-cells/>) |  |
| Genomic Medicine (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/genomic-medicine/>) |  |
| Geo-Energy with Machine Learning and Data Science MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/geo-energy-machine-learning-data-science/>) |  |
| Geological Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/geological-engineering/>) |  |
| Geotechnical Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/geotechnical-engineering/>) |  |
| Geotechnical Engineering with Offshore Renewables MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/offshore-renewables/>) |  |
| Global Health Management MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/global-health-management/>) |  |
| Global Online MBA | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/global-mba/>) |  |
| Green Chemistry: Energy and the Environment MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/green-chemistry/>) |  |
| Health Data Analytics and Machine Learning MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/health-data-analytics/>) |  |
| Health Policy (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/health-policy/>) |  |
| Human and Biological Robotics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/human-biological-robotics/>) |  |
| Human Molecular Genetics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/human-molecular-genetics/>) |  |
| Hydrology and Water Resources Management MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/hydrology/>) |  |
| Immunology (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/immunology/>) |  |
| Innovation Design Engineering MA/MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/innovation-design-engineering/>) |  |
| Innovation, Entrepreneurship and Management MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/innovation-entrepreneurship-management/>) |  |
| Investment and Wealth Management MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/investment-wealth-management/>) |  |
| Machine Learning and Big Data in the Physical Sciences MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/machine-learning-physical-sciences/>) |  |
| Machine Learning and Data Science (Online) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/machine-learning-data-science/>) |  |
| Machine Learning and Process Systems Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/process-systems-engineering/>) |  |
| Master of Public Health (Online) MPH | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/mph-online/>) |  |
| Master of Public Health MPH | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/public-health-masters/>) |  |
| Mathematics and Finance MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/mathematics-finance/>) |  |
| Medical Device Design and Entrepreneurship MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/medical-device-design/>) |  |
| Medical Robotics and Image-Guided Intervention MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/medical-robotics/>) |  |
| Medical Robotics and Image-Guided Intervention: Clinical Robotics and AI MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/clinical-robotics-ai/>) |  |
| Medical Ultrasound (Echocardiography) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/medical-ultrasound-echocardiography/>) |  |
| Medical Ultrasound (Vascular) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/medical-ultrasound-vascular/>) |  |
| Molecular and Cellular Biosciences MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-cellular-biosciences/>) |  |
| Molecular Biology and Pathology of Viruses MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-biology/>) |  |
| Molecular Medicine MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-medicine/>) |  |
| Molecular Plant and Microbial Sciences MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/molecular-plant-microbial-sciences/>) |  |
| MSc in Management | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/management/>) |  |
| Nanomaterials MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/nanomaterials/>) |  |
| Nanomedicine and Nanodiagnostics MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/nanomedicine/>) |  |
| Neurotechnology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/neurotechnology/>) |  |
| Optics and Photonics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/optics-photonics/>) |  |
| Photonics MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/photonics/>) |  |
| Physics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/physics/>) |  |
| Physics with Extended Research MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/physics-extended-research/>) |  |
| Physics with Fusion and Plasma Physics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/fusion-plasma/>) |  |
| Physics with Quantum Dynamics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/physics-quantum-dynamics/>) |  |
| Pure Mathematics (Formalisation of Mathematics) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/pure-mathematics-formalisation-msc/>) |  |
| Pure Mathematics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/pure-mathematics-msc/>) |  |
| Quantum Fields and Fundamental Forces MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/quantum-fields-fundamental-forces/>) |  |
| Renewable Energy with AI and Data Science: Geology and Geophysics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/renewable-energy/>) |  |
| Reproductive and Developmental Biology (MSc) | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/reproductive-developmental-biology/>) |  |
| Responsible Mining and Metals Finance MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/responsible-mining-metals-finance/>) |  |
| Risk Management and Financial Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/risk-management-financial-engineering/>) |  |
| Science Communication MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/science-communication/>) |  |
| Science Media Production MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/science-media-production/>) |  |
| Sensor Systems Engineering MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/sensor-systems/>) |  |
| Soft Electronic Materials MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/soft-electronic-materials/>) |  |
| Statistics (Applied Statistics) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/statistics-applied-statistics/>) |  |
| Statistics (Data Science and Machine Learning) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/statistics-data-science/>) |  |
| Statistics (Statistical Finance) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/statistics-statistical-finance/>) |  |
| Statistics (Theory and Methods) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/statistics-theory-methods/>) |  |
| Statistics MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/statistics/>) |  |
| Strategic Marketing (Online) MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/strategic-marketing-online/>) |  |
| Strategic Marketing MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/strategic-marketing/>) |  |
| Structural Biology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/structural-biology/>) |  |
| Sustainability, Environmental Policy and Innovation MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/sustainability-environmental-policy-innovation/>) |  |
| Sustainable Agriculture and Technology MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/sustainable-agriculture-technology/>) |  |
| Sustainable Energy Futures MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/sustainable-energy-futures/>) |  |
| Synthetic Cell Science MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/synthetic-cell-science/>) |  |
| Systems and Synthetic Biology MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/systems-synthetic-biology/>) |  |
| Taxonomy, Biodiversity and Evolution MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/taxonomy-biodiversity/>) |  |
| Translational Neuroscience MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/translational-neuroscience/>) |  |
| Translational Research in Surgery, Perioperative and Critical Care MRes | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/translational-research-perioperative/>) |  |
| Transport MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/transport/>) |  |
| Transport with Data Science MSc | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/transport-data-science/>) |  |
| Weekend MBA | [官网](<https://www.imperial.ac.uk/study/courses/postgraduate-taught/2027/weekend-mba/>) |  |

### 斯坦福大学 · Stanford University

[官网目录](<https://gradadmissions.stanford.edu/explore-programs>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Aeronautics and Astronautics (MS) | [官网](<https://aa.stanford.edu/academics-admissions/graduate-admissions>) |  |
| Applied Physics (MS) | [官网](<https://appliedphysics.stanford.edu/admissions/overview>) |  |
| Art Practice (MFA) | [官网](<https://art.stanford.edu/academics/graduate-programs>) |  |
| Bioengineering (MS) | [官网](<https://bioengineering.stanford.edu/academics-admission/graduate-admission>) |  |
| Biomedical Data Science (MS) | [官网](<https://dbds.stanford.edu/for-prospective-students/>) |  |
| Chemical Engineering (MS) | [官网](<https://cheme.stanford.edu/academics-admissions/graduate-admissions>) |  |
| Civil and Environmental Engineering (MS) | [官网](<https://cee.stanford.edu/academics-admission/graduate-admissions>) |  |
| Clinical Informatics Management (MS) | [官网](<https://med.stanford.edu/master-clinical-informatics-management/admissions.html>) |  |
| Communication (MA) | [官网](<https://comm.stanford.edu/>) |  |
| Community Health and Prevention Research (MS) | [官网](<https://prevention.stanford.edu/education/chpr/external-applicants.html>) |  |
| Computational and Mathematical Engineering (MS) | [官网](<https://icme.stanford.edu/academics-admission/icme-graduate-program-application>) |  |
| Computer Science (MS) | [官网](<https://cs.stanford.edu/admissions/>) |  |
| Design (MS) | [官网](<https://dschool.stanford.edu/study/graduate-degree/admissions>) |  |
| Documentary Film and Video (MFA) | [官网](<https://art.stanford.edu/academics/graduate-programs>) |  |
| Earth and Planetary Sciences (MS) | [官网](<https://epsci.stanford.edu/academics-admissions/graduate-program/application-information>) |  |
| Earth System Science (MS) | [官网](<https://earthsystemscience.stanford.edu/admissions>) |  |
| East Asian Languages and Cultures (MA) | [官网](<https://ealc.stanford.edu/academics/applying-graduate-program>) |  |
| East Asian Studies (MA) | [官网](<https://ceas.stanford.edu/academics/how-apply>) |  |
| Education Data Science (MS) | [官网](<https://ed.stanford.edu/academics/masters/ed-data-science>) |  |
| Electrical Engineering (MS) | [官网](<https://ee.stanford.edu/admissions>) |  |
| Energy Science and Engineering (MS) | [官网](<https://ese.stanford.edu/academics-admissions/ese-admissions>) |  |
| English (MA) | [官网](<https://english.stanford.edu/academics/english-master-arts>) |  |
| Environment and Resources (Joint MS) | [官网](<https://www.gsb.stanford.edu/programs/mba/academic-experience/joint-dual-degrees/e-iper>) | 仅与 MBA 或 JD 组成联合/双学位路径，非一般独立 MS 申请。 |
| Epidemiology and Clinical Research (MS) | [官网](<https://med.stanford.edu/epidemiology-dept>) |  |
| French (MA) | [官网](<https://dlcl.stanford.edu/graduates/graduate-admissions>) |  |
| Geophysics (MS) | [官网](<https://geophysics.stanford.edu/academics-admissions/admissions>) |  |
| German Studies (MA) | [官网](<https://dlcl.stanford.edu/graduates/graduate-admissions>) |  |
| Global and Comparative Education / International Education Policy Analysis (MA) | [官网](<https://ed.stanford.edu/ice>) |  |
| Health Policy (MS) | [官网](<https://healthpolicy.fsi.stanford.edu/content/health-policy-graduate-programs>) |  |
| History (MA) | [官网](<https://history.stanford.edu/academics/graduate-degree-programs>) |  |
| Human Genetics and Genetic Counseling (MS) | [官网](<https://med.stanford.edu/genetic-counseling/admissions.html>) |  |
| Iberian and Latin American Cultures (MA) | [官网](<https://dlcl.stanford.edu/graduates/graduate-admissions>) |  |
| International Policy (MA) | [官网](<https://fsi.stanford.edu/masters-degree/admissions/how-to-apply>) |  |
| Laboratory Animal Science (MS) | [官网](<https://med.stanford.edu/compmed/masters-lab-animal-science/how-to-apply.html>) |  |
| Latin American Studies (MA) | [官网](<https://clas.stanford.edu/academics/masters-arts/how-apply>) |  |
| Learning Design and Technology (MS) | [官网](<https://ed.stanford.edu/ldt>) |  |
| Management Science and Engineering (MS) | [官网](<https://msande.stanford.edu/academics-admissions/graduate/how-apply>) |  |
| Master of Business Administration (MBA) | [官网](<https://www.gsb.stanford.edu/programs/mba>) |  |
| Master of Laws (LLM) in Corporate Governance and Practice | [官网](<https://law.stanford.edu/office-of-student-affairs/the-master-of-laws-llm-degree/>) | 申请者须已在美国以外获得法律第一学位；以当期法学院资格要求为准。 |
| Master of Laws (LLM) in Environmental Law and Policy | [官网](<https://law.stanford.edu/office-of-student-affairs/the-master-of-laws-llm-degree/>) | 申请者须已在美国以外获得法律第一学位；以当期法学院资格要求为准。 |
| Master of Laws (LLM) in International Economic Law, Business and Policy | [官网](<https://law.stanford.edu/office-of-student-affairs/the-master-of-laws-llm-degree/>) | 申请者须已在美国以外获得法律第一学位；以当期法学院资格要求为准。 |
| Master of Laws (LLM) in Law, Science and Technology | [官网](<https://law.stanford.edu/office-of-student-affairs/the-master-of-laws-llm-degree/>) | 申请者须已在美国以外获得法律第一学位；以当期法学院资格要求为准。 |
| Master of Legal Studies (MLS) | [官网](<https://law.stanford.edu/education/degrees/advanced-degree-programs/>) | 面向无既往法律训练、研究需要法律知识的高阶研究生；名额很少。 |
| Master of Liberal Arts (MLA) | [官网](<https://mla.stanford.edu/>) | 非全日制晚间授课，面向有工作与生活经验的成人学生。 |
| Master of Science in Physician Assistant Studies | [官网](<https://med.stanford.edu/pa.html>) | 通过 PA 项目独立招生流程申请。 |
| Master of the Science of Law (JSM) — Stanford Program in International Legal Studies | [官网](<https://law.stanford.edu/education/degrees/advanced-degree-programs/>) | 研究型硕士，面向已在美国以外获得法律第一学位的国际申请者。 |
| Materials Science and Engineering (MS) | [官网](<https://mse.stanford.edu/academics-admissions>) |  |
| Mechanical Engineering (MS) | [官网](<https://me.stanford.edu/academics-admissions/graduate-programs>) |  |
| Music (MA) | [官网](<https://music.stanford.edu/academics/graduate-students/prospective-graduates/admissions>) |  |
| Philosophy (MA) | [官网](<https://philosophy.stanford.edu/graduate-admissions>) |  |
| Policy, Organization, and Leadership Studies (MA) | [官网](<https://ed.stanford.edu/pols>) |  |
| Public Policy (MA) | [官网](<https://publicpolicy.stanford.edu/graduate/graduate-admissions/application-process-stanford-alumni>) | 申请资格有限：包括 Stanford 在读生、近五年校友及符合联合学位条件的外部申请者；需核对官网资格。 |
| Public Policy (MPP) | [官网](<https://publicpolicy.stanford.edu/graduate/graduate-admissions/application-process-stanford-alumni>) | 申请资格有限：包括 Stanford 在读生、近五年校友及符合联合学位条件的外部申请者；需核对官网资格。 |
| Russian, East European and Eurasian Studies (MA) | [官网](<https://creees.stanford.edu/admissions/ma-program-admissions>) |  |
| Slavic Languages and Literatures (MA) | [官网](<https://dlcl.stanford.edu/graduates/graduate-admissions>) |  |
| Stanford MSx (MS in Management) | [官网](<https://www.gsb.stanford.edu/programs/msx>) | 一年制全日制管理学硕士，面向有经验的职业人士。 |
| Stanford Teacher Education Program (MA) | [官网](<https://ed.stanford.edu/step>) | 含 elementary 与 secondary 两条教师培养路径。 |
| Statistics (MS) | [官网](<https://statistics.stanford.edu/graduate-admissions>) |  |
| Symbolic Systems (MS) | [官网](<https://symsys.stanford.edu/graduatesms-admissions/external-admissions>) |  |
| Translational Research and Applied Medicine (MS) | [官网](<https://med.stanford.edu/m-tram.html>) |  |

### 牛津大学 · University of Oxford

[官网目录](<https://www.ox.ac.uk/admissions/graduate/courses/departments>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Bachelor of Civil Law | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/bachelor-civil-law>) | BCL is explicitly described by Oxford as an advanced master's-level graduate law degree despite its historical title. |
| BPhil in Philosophy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/bphil-philosophy>) |  |
| Executive Master of Business Administration (EMBA) | [官网](<https://www.sbs.ox.ac.uk/programmes/mbas/oxford-executive-mba>) |  |
| Magister Juris | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/magister-juris>) |  |
| Master of Business Administration (MBA) | [官网](<https://www.sbs.ox.ac.uk/programmes/mbas/oxford-mba>) |  |
| Master of Fine Art (MFA) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mfa-fine-art>) |  |
| Master of Public Policy (MPP) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/master-public-policy>) |  |
| MPH in Public Health Research | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mph-public-health-research>) |  |
| MPhil in Ancient History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-ancient-history>) |  |
| MPhil in Buddhist Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-buddhist-studies>) |  |
| MPhil in Celtic Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-celtic-studies>) |  |
| MPhil in Classical Archaeology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-classical-archaeology>) |  |
| MPhil in Classical Indian Religion | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-classical-indian-religion>) |  |
| MPhil in Comparative Social Policy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-comparative-social-policy>) |  |
| MPhil in Cuneiform Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-cuneiform-studies>) |  |
| MPhil in Development Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-development-studies>) |  |
| MPhil in Eastern Christian Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-eastern-christian-studies>) |  |
| MPhil in Economic and Social History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-economic-and-social-history>) |  |
| MPhil in Economics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-economics>) |  |
| MPhil in Egyptology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-egyptology>) |  |
| MPhil in English Studies (Medieval Period) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-english-studies-medieval-period>) |  |
| MPhil in Evidence-Based Social Intervention and Policy Evaluation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-social-intervention-and-policy-evaluation>) |  |
| MPhil in Global and Area Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-global-and-area-studies>) |  |
| MPhil in Greek and/or Latin Languages and Literature | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-greek-andor-latin-languages-and-literature>) |  |
| MPhil in History (British and European History 1700-1850) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-british-and-european>) |  |
| MPhil in History (Early Modern History 1500-1700) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-early-modern>) |  |
| MPhil in History (History of War) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-war>) |  |
| MPhil in History (Intellectual History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-intellectual>) |  |
| MPhil in History (Medieval History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-medieval>) |  |
| MPhil in History (Modern British History 1850-present) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-modern-british>) |  |
| MPhil in History (Modern European History 1850-present) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-modern-european>) |  |
| MPhil in History (US History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-united-states>) |  |
| MPhil in History (Women's, Gender and Queer History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-womens-gender-queer>) |  |
| MPhil in History of Science, Medicine and Technology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-history-science-medicine-and-technology>) |  |
| MPhil in International Relations | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-international-relations>) |  |
| MPhil in Islamic Art and Architecture | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-islamic-art-and-architecture>) |  |
| MPhil in Islamic Studies and History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-islamic-studies-and-history>) |  |
| MPhil in Japanese Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-japanese-studies>) |  |
| MPhil in Jewish Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-jewish-studies>) |  |
| MPhil in Jewish Studies in the Graeco-Roman Period | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-jewish-studies-graeco-roman-period>) |  |
| MPhil in Judaism and Christianity in the Graeco-Roman World | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-judaism-and-christianity-graeco-roman-world>) |  |
| MPhil in Late Antique and Byzantine Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-late-antique-and-byzantine-studies>) |  |
| MPhil in Latin American Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-latin-american-studies>) |  |
| MPhil in Law | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-law>) |  |
| MPhil in Linguistics, Philology and Phonetics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-linguistics-philology-phonetics>) |  |
| MPhil in Medical Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-medical-anthropology>) |  |
| MPhil in Modern Chinese Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-modern-chinese-studies>) |  |
| MPhil in Modern Languages | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-modern-languages>) |  |
| MPhil in Modern Middle Eastern Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-modern-middle-eastern-studies>) |  |
| MPhil in Music (Composition) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-music-composition>) |  |
| MPhil in Music (Musicology) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-music-musicology>) |  |
| MPhil in Music (Performance) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-music-performance>) |  |
| MPhil in Philosophical Theology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-philosophical-theology>) |  |
| MPhil in Politics (Comparative Government) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-politics-comparative-government>) |  |
| MPhil in Politics (European Politics and Society) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-politics-european-politics-and-society>) |  |
| MPhil in Politics (Political Theory) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-politics-political-theory>) |  |
| MPhil in Russian and East European Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-russian-and-east-european-studies>) |  |
| MPhil in Slavonic Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-slavonic-studies>) |  |
| MPhil in Social Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-social-anthropology>) |  |
| MPhil in Socio-Legal Research | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-socio-legal-research>) |  |
| MPhil in Sociology and Demography | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-sociology-and-demography>) |  |
| MPhil in Theology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-theology>) |  |
| MPhil in Tibetan and Himalayan Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-tibetan-and-himalayan-studies>) |  |
| MPhil in Traditional East Asia | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-traditional-east-asia>) |  |
| MPhil in Visual, Material and Museum Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mphil-visual-material-and-museum-anthropology>) |  |
| MSc by Research in Biochemistry | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-biochemistry>) |  |
| MSc by Research in Biology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-biology>) |  |
| MSc by Research in Chemistry | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-chemistry>) |  |
| MSc by Research in Clinical Neurosciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-clinical-neurosciences>) |  |
| MSc by Research in Earth Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-earth-sciences>) |  |
| MSc by Research in Engineering Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-engineering-science>) |  |
| MSc by Research in Experimental Psychology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-experimental-psychology>) |  |
| MSc by Research in Materials | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-materials>) |  |
| MSc by Research in Mathematics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-mathematics>) |  |
| MSc by Research in Medical Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-medical-sciences>) |  |
| MSc by Research in Molecular and Cellular Medicine | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-molecular-and-cellular-medicine>) |  |
| MSc by Research in Musculoskeletal Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-musculoskeletal-sciences>) |  |
| MSc by Research in Oncology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-oncology>) |  |
| MSc by Research in Paediatrics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-paediatrics>) |  |
| MSc by Research in Pharmacology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-pharmacology>) |  |
| MSc by Research in Physiology, Anatomy and Genetics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-physiology-anatomy-and-genetics>) |  |
| MSc by Research in Psychiatry | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-psychiatry>) |  |
| MSc by Research in Statistics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-statistics>) |  |
| MSc by Research in Surgical Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-surgical-sciences>) |  |
| MSc by Research in Women's and Reproductive Health | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-research-womens-and-reproductive-health>) |  |
| MSc in Advanced Computer Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-advanced-computer-science>) |  |
| MSc in African Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-african-studies>) |  |
| MSc in Applied Cancer Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-applied-cancer-science>) |  |
| MSc in Applied Digital Health | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-applied-digital-health>) |  |
| MSc in Applied Financial Economics | [官网](<https://www.sbs.ox.ac.uk/programmes/degrees/msc-applied-financial-economics>) |  |
| MSc in Applied Landscape Archaeology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-applied-landscape-archaeology>) |  |
| MSc in Applied Linguistics and Second Language Acquisition | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-applied-linguistics-second-language-acquisition>) |  |
| MSc in Applied Linguistics for Language Teaching | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-applied-linguistics-for-language-teaching>) |  |
| MSc in Archaeological Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-archaeological-science>) |  |
| MSc in Archaeology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-archaeology>) |  |
| MSc in Artificial Intelligence for Business | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-artificial-intelligence-for-business>) |  |
| MSc in Artificial Intelligence for Engineering Biology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-artificial-intelligence-for-engineering-biology>) |  |
| MSc in Autonomous Robotics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-autonomous-robotics>) |  |
| MSc in Biodiversity, Conservation and Nature Recovery | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-biodiversity-conservation-and-nature-recovery>) |  |
| MSc in Clinical and Therapeutic Neuroscience | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-clinical-and-therapeutic-neuroscience>) |  |
| MSc in Clinical Embryology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-clinical-embryology>) |  |
| MSc in Clinical Trials | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-clinical-trials>) |  |
| MSc in Cognitive Behavioural Therapy (Clinical) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-cognitive-behavioural-therapy-clinical>) |  |
| MSc in Cognitive Behavioural Therapy (Research) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-cognitive-behavioural-therapy-research>) |  |
| MSc in Comparative Social Policy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-comparative-social-policy>) |  |
| MSc in Contemporary Chinese Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-contemporary-chinese-studies>) |  |
| MSc in Criminology and Criminal Justice | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-criminology-and-criminal-justice>) |  |
| MSc in Digital Scholarship | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-digital-scholarship>) |  |
| MSc in Economic and Social History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-economic-and-social-history>) |  |
| MSc in Economics for Development | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-economics-development>) |  |
| MSc in Education (Child Development and Education) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-education-child-development-and-education>) |  |
| MSc in Education (Comparative and International Education) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-education-comparative-international-education>) |  |
| MSc in Education (Digital and Social Change) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-education-digital-and-social-change>) |  |
| MSc in Education (Higher Education) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-education-higher-education>) |  |
| MSc in Education (Research Design and Methodology) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-education-research-design-and-methodology>) |  |
| MSc in Educational Assessment | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-educational-assessment>) |  |
| MSc in Energy Systems | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-energy-systems>) |  |
| MSc in English Local History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-english-local-history>) |  |
| MSc in Environmental Change and Policy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-environmental-change-and-policy>) |  |
| MSc in Evidence-Based Health Care | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-evidence-based-health-care>) |  |
| MSc in Evidence-Based Health Care (Medical Statistics) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-evidence-based-health-care-medical-statistics>) |  |
| MSc in Evidence-Based Social Intervention and Policy Evaluation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-social-intervention-and-policy-evaluation>) |  |
| MSc in Experimental and Translational Therapeutics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-experimental-and-translational-therapeutics>) |  |
| MSc in Financial Economics | [官网](<https://www.sbs.ox.ac.uk/programmes/degrees/msc-financial-economics>) |  |
| MSc in Genomic Medicine | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-genomic-medicine>) |  |
| MSc in Global Governance and Diplomacy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-global-governance-and-diplomacy>) |  |
| MSc in Global Health Science and Epidemiology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-global-health-science-and-epidemiology>) |  |
| MSc in Global Healthcare Leadership | [官网](<https://www.sbs.ox.ac.uk/programmes/degrees/msc-global-healthcare-leadership>) |  |
| MSc in Health Service Improvement and Evaluation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-health-service-improvement-and-evaluation>) |  |
| MSc in History of Science, Medicine and Technology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-history-science-medicine-and-technology>) |  |
| MSc in Integrated Immunology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-integrated-immunology>) |  |
| MSc in Intellectual Property | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-intellectual-property>) |  |
| MSc in International Health and Tropical Medicine | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-international-health-and-tropical-medicine>) |  |
| MSc in International Human Rights Law | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-international-human-rights-law>) |  |
| MSc in Japanese Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-japanese-studies>) |  |
| MSc in Latin American Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-latin-american-studies>) |  |
| MSc in Law and Finance | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-law-and-finance>) |  |
| MSc in Law, Governance and Artificial Intelligence | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-law-governance-and-artificial-intelligence>) |  |
| MSc in Learning and Teaching | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-learning-and-teaching>) |  |
| MSc in Major Programme Management | [官网](<https://www.sbs.ox.ac.uk/programmes/degrees/msc-major-programme-management>) |  |
| MSc in Mathematical and Computational Finance | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-mathematical-and-computational-finance>) |  |
| MSc in Mathematical and Theoretical Physics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-mathematical-and-theoretical-physics>) |  |
| MSc in Mathematical Modelling and Scientific Computing | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-mathematical-modelling-and-scientific-computing>) |  |
| MSc in Mathematical Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-mathematical-sciences>) |  |
| MSc in Mathematics and Foundations of Computer Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-mathematics-and-foundations-of-computer-science>) |  |
| MSc in Medical Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-medical-anthropology>) |  |
| MSc in Medical Education | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-medical-education>) |  |
| MSc in Medical Physics with Radiobiology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-medical-physics-with-radiobiology>) |  |
| MSc in Migration Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-migration-studies>) |  |
| MSc in Modelling for Global Health | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-modelling-for-global-health>) |  |
| MSc in Modern Middle Eastern Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-modern-middle-eastern-studies>) |  |
| MSc in Modern South Asian Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-modern-south-asian-studies>) |  |
| MSc in Musculoskeletal Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-musculoskeletal-sciences>) |  |
| MSc in Nanotechnology for Medicine and Health Care | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-nanotechnology-for-medicine-and-health-care>) |  |
| MSc in Nature, Society and Environmental Governance | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-nature-society-and-environmental-governance>) |  |
| MSc in Neuroscience | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-neuroscience>) |  |
| MSc in Paediatric Infectious Diseases | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-paediatric-infectious-diseases>) |  |
| MSc in Pain Neurosciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-pain-neurosciences>) |  |
| MSc in Pharmacology: Science with Innovation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-pharmacology>) |  |
| MSc in Politics of Global Challenges | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-politics-of-global-challenges>) |  |
| MSc in Precision Cancer Medicine | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-precision-cancer-medicine>) |  |
| MSc in Public Policy Research | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-public-policy-research>) |  |
| MSc in Quantum Technologies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-quantum-technologies>) |  |
| MSc in Radiobiology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-radiobiology>) |  |
| MSc in Refugee and Forced Migration Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-refugee-and-forced-migration-studies>) |  |
| MSc in Reproductive Genetics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-reproductive-genetics>) |  |
| MSc in Russian and East European Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-russian-and-east-european-studies>) |  |
| MSc in Sleep Medicine | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-sleep-medicine>) |  |
| MSc in Social Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-social-anthropology>) |  |
| MSc in Social Data Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-social-data-science>) |  |
| MSc in Social Science of the Internet | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-social-science-of-the-internet>) |  |
| MSc in Sociology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-sociology>) |  |
| MSc in Software and Systems Security | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-software-and-systems-security>) |  |
| MSc in Software Engineering | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-software-engineering>) |  |
| MSc in Statistical Science | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-statistical-science>) |  |
| MSc in Surgical Science and Practice | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-surgical-science-and-practice>) |  |
| MSc in Sustainability, Enterprise and the Environment | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-sustainability-enterprise-and-the-environment>) |  |
| MSc in Sustainable Urban Development | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-sustainable-urban-development>) |  |
| MSc in Taxation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-taxation>) |  |
| MSc in Teacher Education | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-teacher-education>) |  |
| MSc in Theoretical and Computational Chemistry | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-theoretical-and-computational-chemistry>) |  |
| MSc in Translational Health Sciences | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-translational-health-sciences>) |  |
| MSc in Visual, Material and Museum Anthropology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-visual-material-and-museum-anthropology>) |  |
| MSc in Water Science, Policy and Management | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/msc-water-science-policy-and-management>) |  |
| MSt in Ancient History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-ancient-history>) |  |
| MSt in Ancient Philosophy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-ancient-philosophy>) |  |
| MSt in Asian and Middle Eastern Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-asian-and-middle-eastern-studies>) |  |
| MSt in Bible Interpretation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-bible-interpretation>) |  |
| MSt in Celtic Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-celtic-studies>) |  |
| MSt in Classical Archaeology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-classical-archaeology>) |  |
| MSt in Classical Hebrew Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-classical-hebrew-studies>) |  |
| MSt in Comparative Literature and Critical Translation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-comparative-literature-and-critical-translation>) |  |
| MSt in Contemporary Art History and Theory | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-contemporary-art-history-and-theory>) |  |
| MSt in Creative Translation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-creative-translation>) |  |
| MSt in Creative Writing | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-creative-writing>) |  |
| MSt in Diplomatic Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-diplomatic-studies>) |  |
| MSt in English (1550-1700) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-1550-1700>) |  |
| MSt in English (1700-1830) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-1700-1830>) |  |
| MSt in English (1830-1914) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-1830-1914>) |  |
| MSt in English (1900-present) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-1900-present>) |  |
| MSt in English (650-1550) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-650-1550>) |  |
| MSt in English and American Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-english-and-american-studies>) |  |
| MSt in Film Aesthetics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-film-aesthetics>) |  |
| MSt in Global and Imperial History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-global-and-imperial-history>) |  |
| MSt in Greek and/or Latin Languages and Literature | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-greek-andor-latin-languages-and-literature>) |  |
| MSt in Historical Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-historical-studies>) |  |
| MSt in Histories and Cultures of Colonisation | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-histories-and-cultures-of-colonisation>) |  |
| MSt in History (British and European History 1700-1850) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-british-and-european>) |  |
| MSt in History (Early Modern History 1500-1700) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-early-modern>) |  |
| MSt in History (History of War) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-of-war>) |  |
| MSt in History (Intellectual History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-intellectual>) |  |
| MSt in History (Medieval History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-medieval>) |  |
| MSt in History (Modern British History 1850-present) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-modern-british>) |  |
| MSt in History (Modern European History 1850-Present) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-modern-european>) |  |
| MSt in History (US History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-united-states>) |  |
| MSt in History (Women's, Gender and Queer History) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-womens-gender-queer>) |  |
| MSt in History of Art and Visual Culture | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-history-art-and-visual-culture>) |  |
| MSt in History of Design | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-the-history-design>) |  |
| MSt in Islamic Art and Architecture | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-islamic-art-and-architecture>) |  |
| MSt in Islamic Studies and History | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-islamic-studies-and-history>) |  |
| MSt in Jewish Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-jewish-studies>) |  |
| MSt in Jewish Studies in the Graeco-Roman Period | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-jewish-studies-graeco-roman-period>) |  |
| MSt in Korean Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-korean-studies>) |  |
| MSt in Late Antique and Byzantine Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-late-antique-and-byzantine-studies>) |  |
| MSt in Linguistics, Philology and Phonetics (Advanced Study) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-linguistics-philology-phonetics-advanced-study>) |  |
| MSt in Linguistics, Philology and Phonetics (Research Preparation) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-linguistics-philology-phonetics-research-prep>) |  |
| MSt in Literature and Arts | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-literature-and-arts>) |  |
| MSt in Medieval Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-medieval-studies>) |  |
| MSt in Mindfulness-Based Cognitive Therapy | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-mindfulness-based-cognitive-therapy>) |  |
| MSt in Modern Languages | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-modern-languages>) |  |
| MSt in Music (Composition) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-music-composition>) |  |
| MSt in Music (Musicology) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-music-musicology>) |  |
| MSt in Music (Performance) | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-music-performance>) |  |
| MSt in Philosophical Theology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-philosophical-theology>) |  |
| MSt in Philosophy of Physics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-philosophy-physics>) |  |
| MSt in Practical Ethics | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-practical-ethics>) |  |
| MSt in Psychodynamic Practice | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-psychodynamic-practice>) |  |
| MSt in Slavonic Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-slavonic-studies>) |  |
| MSt in Study of Religions | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-study-religions>) |  |
| MSt in Syriac Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-syriac-studies>) |  |
| MSt in Theology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-theology>) |  |
| MSt in Traditional China | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-traditional-china>) |  |
| MSt in Women's, Gender, and Sexuality Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-womens-gender-sexuality-studies>) |  |
| MSt in World Literatures in English | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-world-literatures-english>) |  |
| MSt in Yiddish Studies | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mst-yiddish-studies>) |  |
| MTh in Applied Theology | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/mth-applied-theology>) |  |
| Oxford 1+1 MBA Programme | [官网](<https://www.sbs.ox.ac.uk/programmes/mbas/oxford-11-mba>) | Two-degree master's pathway; separate Saïd Business School application process. |
| Public Policy 1+1 | [官网](<https://www.ox.ac.uk/admissions/graduate/courses/public-policy-1plus1-programme>) | Two-degree master's pathway; see the official programme page for the component degrees. |

### 哈佛大学 · Harvard University

[官网目录](<https://www.harvard.edu/programs/?degree_levels=graduate>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Master in Business Administration (M.B.A.) | [官网](<https://www.harvard.edu/programs/business-administration/>) |  |
| Master in Design Engineering (M.D.E.) | [官网](<https://www.harvard.edu/programs/master-in-design-engineering/>) |  |
| Master in Design Studies (M.Des.) | [官网](<https://www.harvard.edu/programs/design-studies/>) |  |
| Master in Education (Ed.M.) — Education Leadership (online) | [官网](<https://www.harvard.edu/programs/education-leadership-online/>) | 非全日制线上 Ed.M.，面向有经验的职业人士。 |
| Master in Education (Ed.M.) — Education Leadership, Organizations, and Entrepreneurship | [官网](<https://www.harvard.edu/programs/education-leadership-organizations-and-entrepreneurship/>) |  |
| Master in Education (Ed.M.) — Education Policy and Analysis | [官网](<https://www.harvard.edu/programs/education-policy-and-analysis/>) |  |
| Master in Education (Ed.M.) — Human Development and Education | [官网](<https://www.harvard.edu/programs/human-development-and-education/>) |  |
| Master in Education (Ed.M.) — Learning Design, Innovation, and Technology | [官网](<https://www.harvard.edu/programs/learning-design-innovation-and-technology/>) |  |
| Master in Education (Ed.M.) — Teaching and Teacher Leadership | [官网](<https://www.harvard.edu/programs/teaching-and-teacher-leadership/>) |  |
| Master in Health Care Management (M.H.C.M.) | [官网](<https://www.harvard.edu/programs/health-care-management/>) |  |
| Master in Landscape Architecture I | [官网](<https://www.harvard.edu/programs/landscape-architecture/>) |  |
| Master in Landscape Architecture II (M.L.A.) | [官网](<https://www.harvard.edu/programs/landscape-architecture/>) |  |
| Master in Public Administration (M.P.A.) | [官网](<https://www.harvard.edu/programs/public-administration/>) |  |
| Master in Public Administration in International Development (M.P.A./I.D.) | [官网](<https://www.harvard.edu/programs/public-administration-in-international-development/>) |  |
| Master in Public Health in Epidemiology (M.P.H.-Epi) | [官网](<https://www.harvard.edu/programs/public-health-in-epidemiology/>) |  |
| Master in Public Policy (M.P.P.) | [官网](<https://www.harvard.edu/programs/public-policy/>) |  |
| Master in Real Estate (M.R.E.) | [官网](<https://www.harvard.edu/programs/real-estate/>) |  |
| Master in Urban Planning (M.U.P.) | [官网](<https://www.harvard.edu/programs/urban-planning-and-design/>) |  |
| Master of Architecture I (M.Arch. ) | [官网](<https://www.harvard.edu/programs/master-in-architecture-i/>) |  |
| Master of Architecture II (M.Arch.) | [官网](<https://www.harvard.edu/programs/master-in-architecture-i/>) |  |
| Master of Architecture in Urban Design (M.A.U.D.) | [官网](<https://www.harvard.edu/programs/urban-planning-and-design/>) |  |
| Master of Arts (AM) — Near Eastern Languages and Civilizations | [官网](<https://gsas.harvard.edu/program/near-eastern-languages-and-civilizations>) | 须具备相应近东语言基础，并具有法语或德语高级阅读能力。 |
| Master of Arts (M.A.) — History of Science | [官网](<https://www.harvard.edu/programs/history-of-science/>) | 独立 AM 仅极少数名额；外部申请者按个案审理，并须全日制驻校。 |
| Master of Arts (M.A.) — Middle Eastern Studies | [官网](<https://www.harvard.edu/programs/middle-eastern-studies/>) |  |
| Master of Arts (M.A.) — Regional Studies—East Asia | [官网](<https://www.harvard.edu/programs/regional-studies-east-asia/>) |  |
| Master of Arts (M.A.) — Regional Studies—Russia, Eastern Europe, and Central Asia | [官网](<https://www.harvard.edu/programs/regional-studies-russia-eastern-europe-and-central-asia/>) |  |
| Master of Arts (M.A.) — South Asian Studies | [官网](<https://www.harvard.edu/programs/south-asian-studies/>) |  |
| Master of Divinity (M.Div.) | [官网](<https://www.harvard.edu/programs/divinity/>) |  |
| Master of Engineering (M.E.) — Computational Science and Engineering | [官网](<https://www.harvard.edu/programs/computational-science-and-engineering/>) |  |
| Master of Landscape Architecture in Urban Design (M.L.A.U.D.) | [官网](<https://www.harvard.edu/programs/landscape-architecture/>) |  |
| Master of Laws (LL.M.) | [官网](<https://www.harvard.edu/programs/law/>) |  |
| Master of Liberal Arts (A.L.M.) — Anthropology (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/anthropology/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Biology (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/biology/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Biotechnology (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/biotechnology/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Computer Science (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/computer-science/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Creative Writing and Literature (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/creative-writing-and-literature/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Cybersecurity (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/cybersecurity/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Data Science and Artificial Intelligence (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/data-science-and-artificial-intelligence/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Digital Media Design and Creative AI (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/digital-media-design/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — English (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/english/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Finance (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/finance/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Global Development Practice (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/global-development-practice/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Government (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/government/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — History (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/history/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Industrial-Organizational Psychology (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/industrial-organizational-psychology/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — International Relations (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/international-relations/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Journalism (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/journalism/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Management (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/management/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Mathematics for Teaching (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/mathematics-for-teaching/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Museum Studies (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/museum-studies/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Psychology (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/psychology/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Religion (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/religion/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Sustainability (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/sustainability/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Liberal Arts (A.L.M.) — Systems Engineering (Harvard Extension School) | [官网](<https://www.harvard.edu/programs/systems-engineering/>) | Harvard Extension School 的 ALM in Extension Studies 学位路径；采用先完成指定课程的 performance-based admissions，不是 GSAS 硕士。 |
| Master of Medical Sciences (M.M.Sc.) — Biomedical Informatics | [官网](<https://www.harvard.edu/programs/biomedical-informatics/>) |  |
| Master of Medical Sciences (M.M.Sc.) — Clinical Investigation | [官网](<https://www.harvard.edu/programs/clinical-investigation/>) |  |
| Master of Medical Sciences (M.M.Sc.) — Dental Education | [官网](<https://www.harvard.edu/programs/dental-education/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Dental Public Health | [官网](<https://www.harvard.edu/programs/dental-public-health/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Endodontics | [官网](<https://www.harvard.edu/programs/endodontics/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Global Health Delivery | [官网](<https://www.harvard.edu/programs/global-health-delivery/>) |  |
| Master of Medical Sciences (M.M.Sc.) — Immunology | [官网](<https://www.harvard.edu/programs/immunology/>) |  |
| Master of Medical Sciences (M.M.Sc.) — Medical Education | [官网](<https://www.harvard.edu/programs/medical-education/>) |  |
| Master of Medical Sciences (M.M.Sc.) — Oral Medicine | [官网](<https://www.harvard.edu/programs/oral-medicine/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Orthodontics | [官网](<https://www.harvard.edu/programs/orthodontics/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Periodontology | [官网](<https://www.harvard.edu/programs/periodontology/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Prosthodontics | [官网](<https://www.harvard.edu/programs/prosthodontics/>) | 牙科高级研究生教育硕士路径；须核对牙科/专业学历与临床培训等资格要求。 |
| Master of Medical Sciences (M.M.Sc.) — Therapeutic Sciences | [官网](<https://www.harvard.edu/programs/therapeutic-sciences/>) |  |
| Master of Public Health (M.P.H.) | [官网](<https://www.harvard.edu/programs/public-health/>) |  |
| Master of Public Health (M.P.H.) (Summer-only Clinical Effectiveness) | [官网](<https://www.harvard.edu/programs/public-health/>) | summer-only 临床效果路径，面向有相应临床背景的申请者。 |
| Master of Public Health Generalist (M.P.H.-GEN) | [官网](<https://www.harvard.edu/programs/public-health/>) | 线上 Generalist 路径，需核对专业经验与资格要求。 |
| Master of Religion and Public Life (M.R.P.L.) | [官网](<https://www.harvard.edu/programs/religion/>) |  |
| Master of Science (S.M.) — Bioethics | [官网](<https://www.harvard.edu/programs/bioethics/>) |  |
| Master of Science (S.M.) — Biostatistics | [官网](<https://www.harvard.edu/programs/biostatistics/>) |  |
| Master of Science (S.M.) — Clinical Research | [官网](<https://www.harvard.edu/programs/clinical-research/>) |  |
| Master of Science (S.M.) — Clinical Service Operations | [官网](<https://www.harvard.edu/programs/clinical-service-operations/>) |  |
| Master of Science (S.M.) — Computational Biology and Quantitative Genetics | [官网](<https://www.harvard.edu/programs/computational-biology-and-quantitative-genetics/>) |  |
| Master of Science (S.M.) — Computational Science and Engineering | [官网](<https://www.harvard.edu/programs/computational-science-and-engineering/>) |  |
| Master of Science (S.M.) — Data Science | [官网](<https://www.harvard.edu/programs/data-science/>) |  |
| Master of Science (S.M.) — Environmental Health | [官网](<https://www.harvard.edu/programs/environmental-health/>) |  |
| Master of Science (S.M.) — Global Health and Population | [官网](<https://www.harvard.edu/programs/global-health-and-population/>) |  |
| Master of Science (S.M.) — Health Data Science | [官网](<https://www.harvard.edu/programs/health-data-science/>) |  |
| Master of Science (S.M.) — Health Policy and Management | [官网](<https://www.harvard.edu/programs/health-care-management/>) |  |
| Master of Science (S.M.) — Healthcare Quality and Safety | [官网](<https://www.harvard.edu/programs/healthcare-quality-and-safety/>) |  |
| Master of Science (S.M.) — Media, Medicine, and Health | [官网](<https://www.harvard.edu/programs/science-in-media-medicine-and-health/>) |  |
| Master of Science (S.M.) — Social and Behavioral Sciences | [官网](<https://www.harvard.edu/programs/social-and-behavioral-sciences/>) |  |
| Master of Science in Epidemiology (M.S.-Epi.) | [官网](<https://www.harvard.edu/programs/public-health-in-epidemiology/>) | summer-only 路径；要求医生或相关领域硕士层次专业背景。 |
| Master of Theological Studies (M.T.S.) | [官网](<https://www.harvard.edu/programs/theology/>) |  |
| Master of Theology (Th.M.) | [官网](<https://www.harvard.edu/programs/theology/>) |  |
| Mid-Career Master in Public Administration (M.C./M.P.A.) | [官网](<https://www.harvard.edu/programs/public-administration/>) |  |
| MS/MBA Biotechnology: Life Sciences | [官网](<https://www.harvard.edu/programs/biotechnology-life-sciences/>) | 仅通过 HBS 与 GSAS 的 MS/MBA 联合项目授予该 SM，不是独立硕士申请。 |
| MS/MBA: Engineering Sciences | [官网](<https://gsas.harvard.edu/program/msmba>) | 通过 Harvard Business School 申请的联合 MBA/SM；非独立 Engineering Sciences SM。 |

### 剑桥大学 · University of Cambridge

[官网目录](<https://www.postgraduate.study.cam.ac.uk/courses>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| (flexible, intensive) Genomic Medicine MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstgmf>) |  |
| (flexible) Genomic Medicine MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstgmx>) |  |
| Advanced Chemical Engineering MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egcempace>) |  |
| Advanced Computer Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cscsmpacs>) |  |
| Advanced Materials for the Energy Transition MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcmmmpame>) |  |
| African Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/poafmpafs>) |  |
| AI Ethics and Society MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstaie>) |  |
| American History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpamh>) |  |
| Anglo-Saxon, Norse and Celtic MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elasmpanc>) |  |
| Anthropocene Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaggmpans>) |  |
| Applied Criminology and Police Management MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwcrstacp>) |  |
| Applied Criminology, Penology and Management MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwcrstcpm>) |  |
| Archaeological Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmparr>) |  |
| Archaeological Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmpars>) |  |
| Archaeology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmpmar>) |  |
| Architecture and Urban Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aharmpaus>) |  |
| Asian and Middle Eastern Studies (Chinese Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpchs>) |  |
| Asian and Middle Eastern Studies (Classical Islamic History and Culture) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpcih>) |  |
| Asian and Middle Eastern Studies (East Asian Popular Culture Across Time) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpapc>) |  |
| Asian and Middle Eastern Studies (Hebrew and Pre-Modern Jewish History and Culture) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammphhc>) |  |
| Asian and Middle Eastern Studies (Hebrew and Semitic Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpahs>) |  |
| Asian and Middle Eastern Studies (Japanese Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpjps>) |  |
| Asian and Middle Eastern Studies (Korean Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpkrs>) |  |
| Asian and Middle Eastern Studies (Modern Middle Eastern Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpmms>) |  |
| Asian and Middle Eastern Studies (Muslim-Jewish Relations) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpmjr>) |  |
| Asian and Middle Eastern Studies by Research (Chinese Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpchr>) |  |
| Asian and Middle Eastern Studies by Research (Japanese Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpjpr>) |  |
| Asian and Middle Eastern Studies by Research (Korean Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpkrr>) |  |
| Asian and Middle Eastern Studies by Research (Middle Eastern Studies) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/amammpmer>) |  |
| Assyriology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmpass>) |  |
| Astronomy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcasmpmay>) |  |
| Astrophysics MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcasasast>) |  |
| Biological Anthropological Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmpbas>) |  |
| Biological Science (Biochemistry) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blbcmpbsc>) |  |
| Biological Science (Genetics) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blgempmbs>) |  |
| Biological Science (MRC Laboratory of Molecular Biology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bllmmpbsm>) |  |
| Biological Science (Pathology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpampbsc>) |  |
| Biological Science (Pharmacology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blphmpbsc>) |  |
| Biological Science (Physiology, Development and Neuroscience) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpdmpbsc>) |  |
| Biological Science (Plant Sciences) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpsmpbsc>) |  |
| Biological Science (Psychology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpympbsc>) |  |
| Biological Science (Sanger Institute) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blsimpbsc>) |  |
| Biological Science (Stem Cell Biology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blscmpdsc>) |  |
| Biological Science (Veterinary Medicine) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvvtmpbsv>) |  |
| Biological Science (Zoology) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blzompbsc>) |  |
| Biological Sciences (Basic & Translational Neuroscience) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpdmpbtn>) |  |
| Biological Sciences (Biomolecular Science) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmpbms>) |  |
| Biological Sciences (Cell Science) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmpces>) |  |
| Biological Sciences (Crop Science) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmpcsc>) |  |
| Biological Sciences (Developmental Biology) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmpdby>) |  |
| Biological Sciences (Infection Biology and Molecular Immunology) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmpimi>) |  |
| Biological Sciences (Reproduction and Embryogenesis) by advanced study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmprae>) |  |
| Bioscience Enterprise MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egcempbse>) |  |
| Biotechnology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egcempbit>) |  |
| Brain Health & Disease: Clinical Neurosciences MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcnmpbhd>) |  |
| Building History MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aharstbhy>) |  |
| Business Administration MBA | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmbmba>) |  |
| Business Administration, Executive EMBA | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbebemb>) |  |
| Cancer Biology and Medicine MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvocmpcbm>) |  |
| Chemical Engineering and Biotechnology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egcempceb>) |  |
| Chemistry MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcchmpmch>) |  |
| Classics MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/clclmpmcl>) |  |
| Climate, Environmental and Urban Policy MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelestceu>) |  |
| Coaching MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstcng>) |  |
| Cognitive Neurosciences MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcmmpcns>) |  |
| Computational Biology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/maammpcbi>) |  |
| Conservation Leadership MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaggmpmcl>) |  |
| Construction Engineering MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegstceg>) |  |
| Corporate Law MCL | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwlwclcl>) |  |
| Creative Writing MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elelstcrw>) |  |
| Criminology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwcrmpmcr>) |  |
| Data Intensive Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcphmpdis>) |  |
| Development Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/podvmpmdv>) |  |
| Digital Humanities MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elelmpdgh>) |  |
| Digital Policy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/leppmpmdp>) |  |
| Early Modern History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpemh>) |  |
| Earth Sciences MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaesasase>) |  |
| Earth Sciences MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaesmpmea>) |  |
| Economic and Social History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpesh>) |  |
| Economic Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ececmpmer>) |  |
| Economics and Data Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ececmpeds>) |  |
| Economics MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ececmpmec>) |  |
| Education (Arts, Creativity & Education) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpeac>) |  |
| Education (Critical Approaches to Children's Literature) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpecl>) |  |
| Education (Critical Approaches to Children's Literature) PGCE entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmepcl>) | PGCE entry only |
| Education (Education, Globalisation and International Development) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpegd>) |  |
| Education (Educational Policy, Leadership and Improvement) full-time MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpels>) |  |
| Education (Educational Policy, Leadership and Improvement) part-time MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmplsi>) |  |
| Education (Knowledge, Power and Politics) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpkpp>) |  |
| Education (Mathematics Education) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpemm>) |  |
| Education (Mathematics Education) PGCE entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmepmm>) | PGCE entry only |
| Education (Primary Education) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpepe>) | Closed this cycle |
| Education (Primary Education) PGCE entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmeppe>) | PGCE entry only; Closed this cycle |
| Education (Psychology and Education) full time MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpepy>) |  |
| Education (Research in Second Language Education) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmpesl>) |  |
| Education (Research in Second Language Education) PGCE entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmepsl>) | PGCE entry only |
| Education (Transforming Practice) PACES entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmetpa>) | PACES entry only |
| Education (Transforming Practice) PGCE entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmetpp>) | PGCE entry only |
| Electrical and Electronic Engineering MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpeee>) |  |
| Energy Technologies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpmet>) |  |
| Engineering for Sustainable Development MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpesd>) |  |
| Engineering MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpmeg>) |  |
| English Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elelmpes>) |  |
| Environmental Policy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelempepl>) |  |
| Ethics of AI, Data and Algorithms MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/phphmpead>) |  |
| Executive MBA (Global) EMBA | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmbmebemg>) |  |
| Film and Screen Studies by Advanced Study MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmmmmpsmc>) |  |
| Film and Screen Studies by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmmmmpfsd>) |  |
| Finance and Economics MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ececmpmfe>) |  |
| Finance MFin | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmffin>) |  |
| Finance MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmpfin>) |  |
| Foundations of Clinical Psychology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvpcmpcps>) |  |
| Genomic Medicine MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmgmpgnm>) |  |
| Genomic Medicine MRes | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmgmrgmd>) |  |
| Genomic Medicine MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmgstgnm>) |  |
| Geography MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaggmpgeo>) |  |
| Global History of Art and Architecture MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ahahmphaa>) |  |
| Global Risk and Resilience MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/iethmpgrr>) |  |
| Health, Medicine and Society MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hphpmphms>) |  |
| Healthcare Data Science (edX) MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicsthdx>) |  |
| Healthcare Data Science MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmgstiic>) |  |
| Heritage Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmphst>) |  |
| History and Philosophy of Science and Medicine MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hphpmpstm>) |  |
| History MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihisthst>) |  |
| History of Art and Visual Culture MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ahahstavc>) |  |
| Human Evolutionary Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aaarmphes>) |  |
| Human-Inspired Artificial Intelligence MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/iethmphia>) |  |
| Industrial Systems, Manufacture, and Management MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpimm>) |  |
| Innovation, Strategy and Organisation MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmpiso>) |  |
| International Relations MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/popistirn>) |  |
| Land Economy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelemplec>) |  |
| Land Economy Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelempler>) |  |
| Latin American Studies (by thesis only) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/polamplad>) |  |
| Latin American Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/polamplas>) |  |
| Law LLM | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwlwllll>) |  |
| Law MLitt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lwlwmllaw>) |  |
| Linguistics and Language Sciences (Research) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmalmptld>) |  |
| Linguistics and Language Sciences (Taught) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmalmptal>) |  |
| Literature, Culture and Thought (Research) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmmmmpeld>) |  |
| Literature, Culture and Thought (Taught) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mmmmmpelc>) |  |
| Machine Learning and Machine Intelligence MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpmsl>) |  |
| Management MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmpmgt>) |  |
| Master of Accounting MAcc | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmcmac>) |  |
| Master of Education (Mathematics Education) PACES entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmepme>) | PACES entry only |
| Master of Education (Primary Education) PACES entry only MEd | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ededmepmp>) | PACES entry only; Closed this cycle |
| Materials Science and Metallurgy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcmmmpmsm>) |  |
| Mathematics (Applied Mathematics) MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/maamasapm>) |  |
| Mathematics (Mathematical Statistics) MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mapmasmst>) |  |
| Mathematics (Pure Mathematics) MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mapmaspmm>) |  |
| Mathematics (Theoretical Physics) MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/maamastph>) |  |
| Mathematics MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/maammpmpm>) |  |
| Medical Education MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstmme>) |  |
| Medical Science (Cambridge Mind and Brain Institute) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvbsmpbsc>) |  |
| Medical Science (CIMR) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvimmpmsc>) |  |
| Medical Science (Clinical Biochemistry) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcbmpmds>) |  |
| Medical Science (Clinical Neurosciences) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcnmpmds>) |  |
| Medical Science (CRUK CI) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcrmpmsc>) |  |
| Medical Science (Genomic Medicine) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmgmpmsg>) |  |
| Medical Science (Haematology) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvhampmsh>) |  |
| Medical Science (Medicine) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvmdmpmsc>) |  |
| Medical Science (Obstetrics and Gynaecology) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvogmpmsc>) |  |
| Medical Science (Oncology) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvocmpmsc>) |  |
| Medical Science (Paediatrics) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvpdmpmsp>) |  |
| Medical Science (Psychiatry) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvpcmpmsc>) |  |
| Medical Science (Radiology) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvrdmpmsc>) |  |
| Medical Science (Surgery) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvsgmpmsc>) |  |
| Medieval History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpmmh>) |  |
| Micro and Nanotechnology Enterprise MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcmmmpmne>) |  |
| Modern British History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpmbh>) |  |
| Modern European History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpmeh>) |  |
| Modern South Asian Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/poasmpmsa>) |  |
| Molecular Mechanisms of Human Disease MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvimmpmhd>) |  |
| MSt Architecture | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstarc>) |  |
| MSt Healthcare Innovation | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegsthci>) |  |
| MSt in Dental Education | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/icicstmde>) |  |
| MSt in Entrepreneurship | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbstmse>) |  |
| Multi-disciplinary Gender Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pogsmpmgs>) |  |
| Music MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/mumumpmst>) |  |
| NeuroAI and Intelligent Systems MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvbsmpnis>) |  |
| Nuclear Energy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmpmne>) |  |
| Obesity, Endocrinology and Metabolism MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcmmpocm>) |  |
| Past and Future Climates MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/eaggmphcm>) |  |
| Philosophy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/phphmpphi>) |  |
| Photonic and Electronic Systems MRes | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egegmrpho>) |  |
| Physics MASt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcphasphy>) |  |
| Physics MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcphmpphy>) |  |
| Planetary Science and Life in the Universe MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcasmppsl>) |  |
| Planning, Growth and Regeneration MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelemppgr>) |  |
| Polar Studies (Scott Polar Research Institute) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/easpmpmps>) |  |
| Political Thought and Intellectual History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimppth>) |  |
| Politics and International Studies MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/popimpirp>) |  |
| Population Health Sciences MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvphmpphs>) |  |
| Precision Medical Imaging and AI MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvrdmppmi>) |  |
| Public Policy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/popimppup>) |  |
| Quantitative Climate and Environmental Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/maammpqce>) |  |
| Real Estate Finance MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelempref>) |  |
| Real Estate MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/lelestres>) |  |
| Scientific Computing MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/pcphmpscm>) |  |
| Sensor Technologies and Applications MRes | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/egcemrmsa>) |  |
| Social Anthropological Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aasampsar>) |  |
| Social Anthropology MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aasampsap>) |  |
| Social Innovation MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbstsil>) |  |
| Sociology (Political and Economic Sociology) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aasomppes>) |  |
| Sociology (The Sociology of Marginality and Exclusion) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aasompsgt>) |  |
| Sociology (The Sociology of Media and Culture) MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/aasompsmc>) |  |
| Stem Cell Medicine MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blscmpscm>) |  |
| Strategy, Marketing, Operations and Organisational Behaviour MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmpsmo>) |  |
| Surgery MCHIR | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvsgmssur>) |  |
| Sustainability Leadership Flexible MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmslstslf>) |  |
| Sustainability Leadership for the Built Environment MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/ahahstdbe>) |  |
| Sustainability Leadership MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmslstslp>) |  |
| Technology Policy MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/bmjbmptpl>) |  |
| Theology, Religion and Philosophy of Religion MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/dvdvmpmtr>) |  |
| Therapeutic Sciences MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blblmptss>) |  |
| Translating Medical Device & Advanced Therapy Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcnmpatr>) |  |
| Translational Medical Research MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvcmmptmr>) |  |
| Veterinary Science (Physiology, Development and Neuroscience) by thesis MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/blpdmpvet>) |  |
| Veterinary Science MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/cvvtmpvet>) |  |
| World History MPhil | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/hihimpwhs>) |  |
| Writing for Performance (EdX) MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elelstwpx>) |  |
| Writing for Performance MSt | [官网](<https://www.postgraduate.study.cam.ac.uk/courses/directory/elelstwfp>) |  |

### 加州理工学院 · California Institute of Technology (Caltech)

[官网目录](<https://gradoffice.caltech.edu/admissions/faq-applicants>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Master of Science in Aeronautics | [官网](<https://aerospace.caltech.edu/academics/grad/grad_an>) | 官方招生 FAQ 列为可直接申请 terminal MS 的三个方向之一；以院系当期招生要求为准。 |
| Master of Science in Electrical Engineering | [官网](<https://www.ee.caltech.edu/academics/grad>) | 官方招生 FAQ 列为可直接申请 terminal MS 的三个方向之一；以院系当期招生要求为准。 |
| Master of Science in Space Engineering | [官网](<https://aerospace.caltech.edu/academics/grad/grad_as>) | 官方招生 FAQ 列为可直接申请 terminal MS 的三个方向之一；以院系当期招生要求为准。 |

### 苏黎世联邦理工学院 · ETH Zurich

[官网目录](<https://ethz.ch/en/studies/master/degree-programmes.html>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Agricultural Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/agricultural-sciences.html>) |  |
| Applied Geophysics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/angewandte-geophysik.html>) |  |
| Applied Mathematics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/mathematics-applied-mathematics.html>) |  |
| Architecture MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/architecture.html>) |  |
| Atmospheric and Climate Science MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/atmosphaere-und-klima.html>) |  |
| Biochemistry - Chemical Biology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/biochemistry.html>) |  |
| Biology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/biology.html>) |  |
| Biomedical Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/biomedical-engineering.html>) |  |
| Biotechnology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/biotechnologie.html>) |  |
| Chemical and Bioengineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/chemical-and-bioengineering.html>) |  |
| Chemistry MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/chemistry.html>) |  |
| Civil Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/civil-engineering.html>) |  |
| Comparative and International Studies MA | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/comparative-and-international-studies.html>) |  |
| Computational Biology and Bioinformatics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/computational-biology-and-bioinformatics.html>) |  |
| Computational Science and Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/computational-science-and-engineering.html>) |  |
| Computer Science MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/computer-science.html>) |  |
| Cyber Security MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/cyber-security.html>) |  |
| Data Science MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/data-science.html>) |  |
| Earth Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/earth-sciences.html>) |  |
| Electrical Engineering and Information Technology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/electrical-engineering-and-information-technology.html>) |  |
| Energy Science and Technology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/energy-science-and-technology.html>) |  |
| Environmental Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/environmental-engineering.html>) |  |
| Environmental Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/environmental-sciences.html>) |  |
| Executive MBA – ETH Zurich and University of St.Gallen | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/EMBA-ETH-HSG.html>) | 继续教育 MAS/EMBA 项目。要求认可的本科或硕士，至少十年工作经验及五年领导经验。 |
| Food Science and Nutrition MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/food-science.html>) |  |
| Geomatics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/geomatics.html>) |  |
| Health Sciences and Technology MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/health-sciences-and-technology.html>) |  |
| High Energy Physics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/high-energy-physics.html>) |  |
| History and Philosophy of Knowledge MA | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/history-and-philosophy-of-knowledge.html>) |  |
| Integrated Building Systems MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/integrated-building-systems.html>) |  |
| Interdisciplinary Brain Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/interdisciplinary-brain-sciences.html>) |  |
| Interdisciplinary Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/interdisciplinary-sciences.html>) |  |
| Landscape Architecture MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/landscape-architecture.html>) |  |
| Management, Technology, and Economics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/management-technology-and-economics.html>) |  |
| MAS ETH EPFL in Urban and Territorial Design | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-epfl-utd.html>) | 继续教育 MAS/EMBA 项目。要求建筑、城市规划、景观、相关工程或城市管理等领域的硕士或同等资格。 |
| MAS ETH in AI and Digital Technology | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-aid.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格，以及毕业后的相关管理经验。 |
| MAS ETH in Applied Technology | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-at.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格，以及毕业后的相关项目、产品或团队管理经验。 |
| MAS ETH in Architecture and Digital Fabrication | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-dfab.html>) | 继续教育 MAS/EMBA 项目。要求建筑学或工程学硕士，或同等资格。 |
| MAS ETH in Built Heritage and Repair | [官网](<https://sce.ethz.ch/programme-und-kurse/suche-angebote/mas/mas-eth-in-built-heritage-repair.html>) | 继续教育 MAS/EMBA 项目。要求建筑或相关学科硕士；有职业经验为佳；要求德语 C1。 |
| MAS ETH in Cyber Security | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-cybersecurity.html>) | 继续教育 MAS/EMBA 项目。要求计算机或相关学科本科，以及与项目主题相关的工作经验。 |
| MAS ETH in Denkmalpflege und Konstruktionsgeschichte | [官网](<https://sce.ethz.ch/programme-und-kurse/suche-angebote/mas/mas-eth-in-denkmalpflege-und-konstruktionsgeschichte.html>) | 继续教育 MAS/EMBA 项目。要求建筑或相关学科硕士；有职业经验为佳；要求德语 C1。 |
| MAS ETH in digital Clinical Research | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-dicr.html>) | 继续教育 MAS/EMBA 项目。要求生命科学相关硕士或同等资格，以及至少两年相关毕业后工作经验。 |
| MAS ETH in Fire Safety Engineering | [官网](<https://sce.ethz.ch/programme-und-kurse/suche-angebote/mas/mas-eth-fse.html>) | 继续教育 MAS/EMBA 项目。要求自然科学或工程学科硕士或同等资格；德语和英语均要求 C1。 |
| MAS ETH in Geschichte und Theorie der Architektur | [官网](<https://sce.ethz.ch/programme-und-kurse/suche-angebote/mas/mas-eth-gta.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格，并具备很好的德语和英语能力。 |
| MAS ETH in Global Cooperation and Sustainable Development | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-gcsd.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格；采取考察学历、实践经历与职业适配的两阶段遴选。 |
| MAS ETH in Management, Technology, and Economics | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-mtec.html>) | 继续教育 MAS/EMBA 项目。要求科学或技术学科硕士或同等资格，以及至少两年职业经验。 |
| MAS ETH in Medical Physics | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-mp.html>) | 继续教育 MAS/EMBA 项目。要求自然科学、技术科学或与医学物理相关医学学科的硕士或同等资格。 |
| MAS ETH in Raumentwicklung | [官网](<https://sce.ethz.ch/programme-und-kurse/suche-angebote/mas/mas-eth-raumentwicklung.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格，以及毕业后至少两年与空间规划相关的职业经验。 |
| MAS ETH in Regenerative Systems | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-drrs.html>) | 继续教育 MAS/EMBA 项目。要求认可的硕士或同等资格、职业经历与个人设计项目方案，并应先开始相关 MOOC。 |
| MAS ETH in Technology and Public Policy | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-eth-tpp.html>) | 继续教育 MAS/EMBA 项目。要求硕士或同等资格及至少三年职业经验；优先自然科学或工程背景。 |
| MAS UPM/ETH in Collective Housing | [官网](<https://sce.ethz.ch/en/programmes-and-courses/search-current-courses/mas/mas-upm-eth-collective-housing.html>) | 继续教育 MAS/EMBA 项目。面向持有建筑学硕士或同等资格的建筑师；两年专业经验为有利条件。 |
| Materials Science and Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/materials-science.html>) |  |
| Mathematics Didactics MA | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/fachdidaktik-mathematik.html>) | 德语授课；PH Zurich 与 ETH 的联合硕士。 |
| Mathematics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/mathematics-applied-mathematics.html>) |  |
| Mechanical Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/mechanical-engineering.html>) |  |
| Neural Systems and Computation MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/neural-systems-and-computation.html>) |  |
| Nuclear Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/nuclear-engineering.html>) |  |
| Pharmaceutical Sciences MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/pharmaceutical-sciences.html>) |  |
| Pharmacy MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/pharmacy.html>) |  |
| Physics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/physics.html>) |  |
| Process Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/process-engineering.html>) |  |
| Quantitative Finance MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/quantitative-finance.html>) |  |
| Quantum Engineering MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/quantum-engineering.html>) |  |
| Robotics, Systems and Control MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/robotics-systems-and-control.html>) |  |
| Science Didactics MA | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/science-didactics.html>) |  |
| Science, Technology and Policy MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/management-and-social-sciences/science-technology-and-policy.html>) |  |
| Space Systems MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/system-oriented-natural-sciences/space-systems.html>) |  |
| Spatial Development and Infrastructure Systems MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/architecture-and-civil-engineering/spatial-development-and-infrastructure-systems.html>) |  |
| Statistics MSc | [官网](<https://ethz.ch/en/studies/master/degree-programmes/natural-sciences-and-mathematics/statistics.html>) |  |

### 伦敦大学学院 · UCL

[官网目录](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Advanced Audiology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-audiology-msc>) |  |
| Advanced Audiology: Audiovestibular Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-audiology-audiovestibular-medicine-msc>) |  |
| Advanced Biomedical Imaging MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-biomedical-imaging-msc>) |  |
| Advanced Clinical Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-clinical-practice-msc>) |  |
| Advanced Clinical Practice: Critical Care Practitioner MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-clinical-practice-msc?option=TMSMDS00442A>) |  |
| Advanced Clinical Practice: Perioperative Care Practitioner MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-clinical-practice-msc?option=TMSMDS00443A>) |  |
| Advanced Materials Science (Data-driven Innovation) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-materials-science-data-driven-innovation-msc>) |  |
| Advanced Materials Science (Energy Storage) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-materials-science-energy-storage-msc>) |  |
| Advanced Materials Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-materials-science-msc>) |  |
| Advanced Materials Science: Materials Innovation and Enterprise MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-materials-science-materials-innovation-and-enterprise-msc>) |  |
| Advanced Materials Science: Sustainability MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-materials-science-sustainability-msc>) |  |
| Advanced Musculoskeletal Physiotherapy Clinical Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-musculoskeletal-physiotherapy-clinical-practice-msc>) |  |
| Advanced Musculoskeletal Physiotherapy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-musculoskeletal-physiotherapy-msc>) |  |
| Advanced Neuroimaging MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-neuroimaging-mres>) |  |
| Advanced Neuroimaging MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-neuroimaging-msc>) |  |
| Advanced Paediatric Physiotherapy Clinical Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-paediatric-physiotherapy-clinical-practice-msc>) |  |
| Advanced Pharmacy Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/advanced-pharmacy-practice-msc>) |  |
| Aesthetics (Aesthetic Surgery) MS | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ms-aesthetics-aesthetic-surgery>) |  |
| Aesthetics (Minimally-invasive Aesthetics) MS | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ms-aesthetics-minimally-invasive-aesthetics>) |  |
| Anaesthesia and Perioperative Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/anaesthesia-and-perioperative-science-msc>) |  |
| Ancient History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ancient-history-ma>) |  |
| Anthropology and Professional Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/anthropology-and-professional-practice-msc>) |  |
| Anthropology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/anthropology-mres>) |  |
| Applied Analytical Chemistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/applied-analytical-chemistry-msc>) |  |
| Applied Infectious Disease Epidemiology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/applied-infectious-disease-epidemiology-msc>) |  |
| Applied Linguistics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/applied-linguistics-ma>) |  |
| Applied Paediatric Neuropsychology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/applied-paediatric-neuropsychology-msc>) |  |
| Aquatic Conservation, Ecology and Restoration MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/aquatic-conservation-ecology-and-restoration-msc>) |  |
| Archaeological Science: Technology and Materials MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/archaeological-science-technology-and-materials-msc>) |  |
| Archaeology and Heritage of Asia MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/archaeology-and-heritage-asia-ma>) |  |
| Archaeology and Heritage of the Mediterranean and Middle East MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/archaeology-and-heritage-mediterranean-and-middle-east-ma>) |  |
| Archaeology MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/archaeology-ma>) |  |
| Architectural Computation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/architectural-computation-msc>) |  |
| Architectural Design MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/architectural-design-march>) |  |
| Architectural History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/architectural-history-ma>) |  |
| Architecture and Historic Urban Environments MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/architecture-and-historic-urban-environments-ma>) |  |
| Architecture MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/architecture-march>) |  |
| Archives and Records Management MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/archives-and-records-management-ma>) |  |
| Art Education, Culture and Practice MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/art-education-culture-and-practice-ma>) |  |
| Artificial Intelligence and Data Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/artificial-intelligence-and-data-engineering-msc>) |  |
| Artificial Intelligence and Medical Imaging MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/artificial-intelligence-and-medical-imaging-msc>) |  |
| Artificial Intelligence Enabled Healthcare MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/artificial-intelligence-enabled-healthcare-mres>) |  |
| Artificial Intelligence for Biomedicine and Healthcare MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/artificial-intelligence-biomedicine-and-healthcare-msc>) |  |
| Artificial Intelligence for Sustainable Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/artificial-intelligence-sustainable-development-msc>) |  |
| Astrophysics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/astrophysics-msc>) |  |
| Audio Storytelling for Radio and Podcast MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/audio-storytelling-radio-and-podcast-ma>) |  |
| Audiological Science (with Clinical Practice) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-audiological-science-clinical-practice>) |  |
| Audiological Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/audiological-science-msc>) |  |
| Banking and Digital Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/banking-and-digital-finance-msc>) |  |
| Behaviour Change MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/behaviour-change-msc>) |  |
| Bio-Integrated Design MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bio-integrated-design-march>) |  |
| Bio-Integrated Design MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bio-integrated-design-msc>) |  |
| Bioarchaeological and Forensic Anthropology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bioarchaeological-and-forensic-anthropology-msc>) |  |
| Biochemical Engineering for Engineers (Advanced) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biochemical-engineering-engineers-msc?option=TMSENG00061A>) | Official named study option under Biochemical Engineering for Engineers MSc; the option label omits the parent programme's MSc award. |
| Biochemical Engineering for Engineers MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biochemical-engineering-engineers-msc>) |  |
| Biochemical Engineering for Scientists MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biochemical-engineering-scientists-msc>) |  |
| Biodiversity and Global Change MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biodiversity-and-global-change-msc>) |  |
| Biodiversity, Evolution and Conservation MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biodiversity-evolution-and-conservation-mres>) |  |
| Biomaterials and Tissue Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biomaterials-and-tissue-engineering-msc>) |  |
| Biomedical Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biomedical-sciences-msc>) |  |
| Bioscience: Innovation and Enterprise MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bioscience-innovation-and-enterprise-msc>) |  |
| Bioscience: Research & Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bioscience-research-development-msc>) |  |
| Bioscience: Research and Development with Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/bioscience-research-and-development-practice-msc>) |  |
| Biosciences MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres>) |  |
| Biosciences: Biochemistry and Molecular Biology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00023A>) |  |
| Biosciences: Biology of Ageing and Age-Related Disease MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00024A>) |  |
| Biosciences: Cell Biology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00025A>) |  |
| Biosciences: Circuits and Systems Neuroscience MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00028A>) |  |
| Biosciences: Computational Biology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00026A>) |  |
| Biosciences: Evolution and Origins of Life MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00027A>) |  |
| Biosciences: Molecular and Cellular Neuroscience MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00029A>) |  |
| Biosciences: Stem Cells and Developmental Genetics MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF0002AA>) |  |
| Biosciences: Structural Biology and Biophysics MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00022A>) |  |
| Biosciences: Vertebrate Form, Function and Evolution MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biosciences-mres?option=TMRLIF00021A>) |  |
| Biotech and Pharmaceutical Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/biotech-and-pharmaceutical-management-msc>) |  |
| Brain and Mind Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/brain-and-mind-sciences-msc>) |  |
| Brain Sciences MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/brain-sciences-mres>) |  |
| Building and Urban Design in Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-building-and-urban-design-development>) |  |
| Built Environment: Environmental Design and Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/built-environment-environmental-design-and-engineering-msc>) |  |
| Built Environment: Sustainable Heritage (Data Science) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/built-environment-sustainable-heritage-data-science-msc>) |  |
| Built Environment: Sustainable Heritage (Heritage Management) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/built-environment-sustainable-heritage-heritage-management-msc>) |  |
| Built Environment: Sustainable Heritage (Heritage Science) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/built-environment-sustainable-heritage-heritage-science-msc>) |  |
| Burns, Plastic and Reconstructive Surgery MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/burns-plastic-and-reconstructive-surgery-msc>) |  |
| Business Administration MBA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/business-administration-mba>) |  |
| Business Analytics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/business-analytics-msc>) |  |
| Business and Sustainability MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/business-and-sustainability-msc>) |  |
| Cancer MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cancer-msc>) |  |
| Cardiovascular Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cardiovascular-science-msc>) |  |
| Cell, Gene and Novel Therapies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cell-gene-and-novel-therapies-msc>) |  |
| Central and South-East European Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/central-and-south-east-european-studies-ma>) |  |
| Chemical Research MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/chemical-research-msc>) |  |
| Chemical Research: Digital Chemistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/chemical-research-msc?option=TMSMAP00111A>) |  |
| Child and Adolescent Mental Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/child-and-adolescent-mental-health-msc>) |  |
| Child Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/child-development-msc>) |  |
| Child Health MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/child-health-mres>) |  |
| Cinematic and Videogame Architecture MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cinematic-and-videogame-architecture-march>) |  |
| Citizenship Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/citizenship-education-ma>) |  |
| City Planning MPlan | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mplan-city-planning>) |  |
| Civil Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/civil-engineering-msc>) |  |
| Civil Engineering with Integrated Design MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/civil-engineering-msc?option=TMSENG00123A>) |  |
| Classics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/classics-ma>) |  |
| Climate Change MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-climate-change>) |  |
| Climate Change Policy and Politics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/climate-change-policy-and-politics-msc>) |  |
| Climate, Innovation and Sustainability Policy MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/climate-innovation-and-sustainability-policy-mpa>) |  |
| Clinical and Public Health Nutrition MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-and-public-health-nutrition-msc>) |  |
| Clinical Drug Development MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-drug-development-mres>) |  |
| Clinical Drug Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-drug-development-msc>) |  |
| Clinical Exercise Physiology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-exercise-physiology-msc>) |  |
| Clinical Mental Health Sciences (Dementia) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-mental-health-sciences-msc?option=TMSBRN00161A>) |  |
| Clinical Mental Health Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-mental-health-sciences-msc>) |  |
| Clinical Neuroscience (Neuromuscular Disease) MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-neuroscience-neuromuscular-disease-mres>) |  |
| Clinical Neuroscience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-neuroscience-msc>) |  |
| Clinical Neuroscience: Neuromuscular Disease MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-neuroscience-neuromuscular-disease-msc>) |  |
| Clinical Neuroscience: Stroke MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-neuroscience-stroke-msc>) |  |
| Clinical Paediatric Neuropsychology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-paediatric-neuropsychology-msc>) |  |
| Clinical Pharmacy, International Practice and Policy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-pharmacy-international-practice-and-policy-msc>) |  |
| Clinical Pharmacy, International Practice and Policy with Extended Placement MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-pharmacy-international-practice-and-policy-extended-placement-msc>) |  |
| Clinical Trials MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/clinical-trials-msc>) |  |
| Cognitive and Decision Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cognitive-and-decision-sciences-msc>) |  |
| Cognitive Neuroscience MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cognitive-neuroscience-mres>) |  |
| Cognitive Neuroscience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cognitive-neuroscience-msc>) |  |
| Comparative Business Economics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/comparative-business-economics-ma>) |  |
| Comparative Economics and Policy MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/comparative-economics-and-policy-ma>) |  |
| Comparative Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/comparative-education-ma>) |  |
| Comparative Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00011A>) |  |
| Comparative Literature MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/comparative-literature-ma>) |  |
| Competition Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00012A>) |  |
| Computational Cancer MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computational-cancer-msc>) |  |
| Computational Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computational-finance-msc>) |  |
| Computational Statistics and Machine Learning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computational-statistics-and-machine-learning-msc>) |  |
| Computer Graphics, Vision and Imaging MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computer-graphics-vision-and-imaging-msc>) |  |
| Computer Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/computer-science-msc>) |  |
| Connected Environments MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/connected-environments-msc>) |  |
| Conservation for Archaeology and Museums MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/conservation-archaeology-and-museums-msc>) |  |
| Conservation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/conservation-msc>) |  |
| Conservation of Contemporary Art and Media MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/conservation-contemporary-art-and-media-msc>) |  |
| Conservative Dentistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/conservative-dentistry-msc>) |  |
| Construction Economics and Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/construction-economics-and-management-msc>) |  |
| Corporate Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00013A>) |  |
| Countering Extremist Crime and Terrorism MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/countering-extremist-crime-and-terrorism-msc>) |  |
| Creative and Collaborative Enterprise MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/creative-and-collaborative-enterprise-ma>) |  |
| Creative Documentary by Practice MFA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mfa-creative-documentary-practice>) |  |
| Creative Health MASc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/creative-health-masc>) |  |
| Creative Writing MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/creative-writing-ma>) |  |
| Creativity, Innovation and Leadership MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/creativity-innovation-and-leadership-msc>) |  |
| Crime and Forensic Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-and-forensic-science-msc>) |  |
| Crime Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-science-msc>) |  |
| Crime Science with Cybercrime MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-science-msc?option=TMSENG00261A>) |  |
| Crime Science with Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-science-msc?option=TMSENG00262A>) |  |
| Crime Science with Policing MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-science-msc?option=TMSENG00264A>) |  |
| Crime Science with Serious and Organised Crime MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/crime-science-msc?option=TMSENG00263A>) |  |
| Cultural Heritage Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/cultural-heritage-studies-ma>) |  |
| Data Science and Machine Learning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/data-science-and-machine-learning-msc>) |  |
| Data Science and Public Policy (Economics) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/data-science-and-public-policy-economics-msc>) |  |
| Data Science and Public Policy (Political Science) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/data-science-and-public-policy-political-science-msc>) |  |
| Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/data-science-msc>) |  |
| Dementia: from Neuroscience to Clinical Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/dementia-neuroscience-clinical-practice-msc>) |  |
| Democracy and Comparative Politics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/democracy-and-comparative-politics-msc>) |  |
| Dental Public Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/dental-public-health-msc>) |  |
| Design and Management for Sustainable Education MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/design-and-management-sustainable-education-msc>) |  |
| Design for Manufacture MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/design-manufacture-march>) |  |
| Designing Audio Experiences: Art, Science and Production MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/designing-audio-experiences-art-science-and-production-ma>) |  |
| Development Policy and Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/development-policy-and-planning-msc>) |  |
| Development, Technology and Innovation Policy MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/development-technology-and-innovation-policy-mpa>) |  |
| Developmental and Educational Psychology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/developmental-and-educational-psychology-msc>) |  |
| Developmental Neuroscience and Psychopathology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/developmental-neuroscience-and-psychopathology-mres>) |  |
| Developmental Psychology and Clinical Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/developmental-psychology-and-clinical-practice-msc>) |  |
| Dietetics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/dietetics-msc>) |  |
| Digital Anthropology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-anthropology-msc>) |  |
| Digital Health and Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-health-and-entrepreneurship-msc>) |  |
| Digital Humanities MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-humanities-ma>) |  |
| Digital Humanities MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-humanities-msc>) |  |
| Digital Innovation Built Asset Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-innovation-built-asset-management-msc>) |  |
| Digital Innovation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-innovation-msc>) |  |
| Digital Manufacturing of Advanced Materials MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-manufacturing-advanced-materials-msc>) |  |
| Digital Media: Critical Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-media-critical-studies-ma>) |  |
| Digital Media: Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-media-education-ma>) |  |
| Digital Media: Production MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-media-production-ma>) |  |
| Digital Technologies and Policy MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/digital-technologies-and-policy-mpa>) |  |
| Disability, Design and Innovation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/disability-design-and-innovation-msc>) |  |
| Drug Design MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/drug-design-mres>) |  |
| Drug Design MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/drug-design-msc>) |  |
| Drug Discovery and Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/drug-discovery-and-development-msc>) |  |
| Drug Discovery and Pharma Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/drug-discovery-and-pharma-management-msc>) |  |
| Early Child Development and Clinical Applications MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/early-child-development-and-clinical-applications-msc>) |  |
| Early Modern Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/early-modern-studies-ma>) |  |
| Early Years Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/early-years-education-ma>) |  |
| Earthquake Engineering with Disaster Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/earthquake-engineering-disaster-management-msc>) |  |
| East European History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/east-european-history-ma>) |  |
| East European Studies MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/east-european-studies-mres>) |  |
| Eating Disorders and Clinical Nutrition MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/eating-disorders-and-clinical-nutrition-msc>) |  |
| Ecology and Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ecology-and-data-science-msc>) |  |
| Ecology and Urban Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ecology-and-urban-engineering-msc>) |  |
| Ecology Climate Change and Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ecology-climate-change-and-health-msc>) |  |
| Economics and Policy of Energy and the Environment MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economics-and-policy-energy-and-environment-msc>) |  |
| Economics MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economics-mres>) |  |
| Economics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economics-msc>) |  |
| Economy, State and Society: Economics and Business MA (International) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economy-state-and-society-economics-and-business-ma-international>) |  |
| Economy, State and Society: History and Society MA (International) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economy-state-and-society-history-and-society-ma-international>) |  |
| Economy, State and Society: Politics and Security MA (International) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economy-state-and-society-politics-and-security-ma-international>) |  |
| Economy, State and Society: Politics and the International Economy MA (International) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/economy-state-and-society-politics-and-international-economy-ma-international>) |  |
| Education (Psychology) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-psychology-ma>) |  |
| Education and International Development MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-and-international-development-ma>) |  |
| Education and Technology MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-and-technology-ma>) |  |
| Education for Health Professionals MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-health-professionals-msc>) |  |
| Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-ma>) |  |
| Education, Conflict, Emergencies and Peace MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-conflict-emergencies-and-peace-ma>) |  |
| Education, Gender and International Development MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-gender-and-international-development-ma>) |  |
| Education, Health Promotion and International Development MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/education-health-promotion-and-international-development-ma>) |  |
| Educational Assessment MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/educational-assessment-ma>) |  |
| Educational Leadership MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/educational-leadership-ma>) |  |
| Educational Neuroscience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/educational-neuroscience-msc>) |  |
| Educational Planning, Economics and International Development MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/educational-planning-economics-and-international-development-ma>) |  |
| Electrochemical Propulsion Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/electrochemical-propulsion-engineering-msc>) |  |
| Emerging Digital Technologies MSc | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/emerging-digital-technologies-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Endodontics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/endodontics-msc>) |  |
| Energy Systems and Data Analytics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/energy-systems-and-data-analytics-msc>) |  |
| Engineering and Education MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/engineering-and-education-msc>) |  |
| Engineering for International Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/engineering-international-development-msc>) |  |
| Engineering with Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/engineering-finance-msc>) |  |
| Engineering with Innovation and Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/engineering-innovation-and-entrepreneurship-msc>) |  |
| English Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/english-education-ma>) |  |
| English Linguistics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/english-linguistics-ma>) |  |
| English: Issues in Modern Culture MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/english-issues-modern-culture-ma>) |  |
| Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-entrepreneurship>) |  |
| Environment and Sustainable Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/environment-and-sustainable-development-msc>) |  |
| Environment, Politics and Society MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/environment-politics-and-society-msc>) |  |
| Environmental Anthropology MSc | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/environmental-anthropology-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Environmental Archaeology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/environmental-archaeology-msc>) |  |
| Environmental Law and Policy LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00015A>) |  |
| Environmental Modelling MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/environmental-modelling-msc>) |  |
| Environmental Systems Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/environmental-systems-engineering-msc>) |  |
| Ethnographic and Documentary Film: Practical MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ethnographic-and-documentary-film-practical-ma>) |  |
| European Culture and Thought MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/european-culture-and-thought-ma>) |  |
| Executive Programme Health MBA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/executive-programme-health-mba>) |  |
| Experimental and Translational Immunology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/experimental-and-translational-immunology-mres>) |  |
| Experimental and Translational Immunology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/experimental-and-translational-immunology-msc>) |  |
| Experimental Pharmacology and Therapeutics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/experimental-pharmacology-and-therapeutics-msc>) |  |
| Film Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/film-studies-ma>) |  |
| Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/finance-msc>) |  |
| Finance with Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/finance-data-science-msc>) |  |
| Financial Mathematics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/financial-mathematics-msc>) |  |
| Financial Risk Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/financial-risk-management-msc>) |  |
| Financial Technology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/financial-technology-msc>) |  |
| Fine Art MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/fine-art-ma>) |  |
| Fine Art MFA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/fine-art-mfa>) |  |
| Future Manufacturing and Nanoscale Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/future-manufacturing-and-nanoscale-engineering-msc>) |  |
| Gender, Society and Representation MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/gender-society-and-representation-ma>) |  |
| Genetics and Multiomics in Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/genetics-and-multiomics-medicine-msc>) |  |
| Genetics of Human Disease MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/genetics-human-disease-msc>) |  |
| Geography Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geography-education-ma>) |  |
| Geophysical Hazards MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geophysical-hazards-msc>) |  |
| Geoscience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geoscience-msc>) |  |
| Geospatial Sciences (Building Information Modelling and Surveying) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geospatial-sciences-building-information-modelling-and-surveying-msc>) |  |
| Geospatial Sciences (Geographic Information Science and Computing) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geospatial-sciences-geographic-information-science-and-computing-msc>) |  |
| Geospatial Sciences (Hydrographic Surveying) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geospatial-sciences-hydrographic-surveying-msc>) |  |
| Geospatial Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/geospatial-sciences-msc>) |  |
| Global Governance and Ethics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-governance-and-ethics-msc>) |  |
| Global Health and Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-health-and-development-msc>) |  |
| Global Healthcare Management (Analytics) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-healthcare-management-analytics-msc>) |  |
| Global Healthcare Management (Finance) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-healthcare-management-finance-msc>) |  |
| Global Healthcare Management (Leadership) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-healthcare-management-leadership-msc>) |  |
| Global Management of Natural Resources (London) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-management-natural-resources-london-msc>) |  |
| Global Management of Natural Resources (with Year in Industry) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-management-natural-resources-msc?option=TMSENG00111A>) |  |
| Global Management of Natural Resources MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-management-natural-resources-msc>) |  |
| Global Mental Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-mental-health-msc>) |  |
| Global Prosperity MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-prosperity-msc>) |  |
| Global Prosperity: Social Economics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-prosperity-msc?option=TMSBEN00071A>) |  |
| Global Urbanism MASc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/global-urbanism-masc>) |  |
| Health Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-data-science-msc>) |  |
| Health Economics and Decision Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-economics-and-decision-science-msc>) |  |
| Health Humanities MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-humanities-ma>) |  |
| Health Informatics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-informatics-msc>) |  |
| Health MBA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-mba>) |  |
| Health Psychology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-psychology-msc>) |  |
| Health Systems, Policy and Innovation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-systems-policy-and-innovation-msc>) |  |
| Health, Technology and Public Policy MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-technology-and-public-policy-mpa>) |  |
| Health, Wellbeing and Sustainable Buildings MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/health-wellbeing-and-sustainable-buildings-msc>) |  |
| Healthcare Facilities MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/healthcare-facilities-msc>) |  |
| Higher Education Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/higher-education-studies-ma>) |  |
| History and Philosophy of Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/history-and-philosophy-science-msc>) |  |
| History Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/history-education-ma>) |  |
| History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/history-ma>) |  |
| History of Art MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ma-history-art>) |  |
| Housing and City Planning MSc | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/housing-and-city-planning-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Human Evolution and Behaviour MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-evolution-and-behaviour-msc>) |  |
| Human Rights Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00017A>) |  |
| Human Rights MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-rights-ma>) |  |
| Human Tissue Repair MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-mres>) |  |
| Human Tissue Repair MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-msc>) |  |
| Human Tissue Repair: Immunotherapy MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-mres?option=TMRMDS00021A>) |  |
| Human Tissue Repair: Immunotherapy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-msc?option=TMSMDS00171A>) |  |
| Human Tissue Repair: Tissue Engineering MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-mres?option=TMRMDS00022A>) |  |
| Human Tissue Repair: Tissue Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-tissue-repair-msc?option=TMSMDS00172A>) |  |
| Human-Computer Interaction MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/human-computer-interaction-msc>) |  |
| Humanitarian Policy and Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/humanitarian-policy-and-practice-msc>) |  |
| Immersive Factual Storytelling MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/immersive-factual-storytelling-ma>) |  |
| Implant Dentistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/implant-dentistry-msc>) |  |
| Infection and Immunity MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/infection-and-immunity-msc>) |  |
| Information Security MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/information-security-msc>) |  |
| Infrastructure Investment and Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/infrastructure-investment-and-finance-msc>) |  |
| Infrastructure Planning, Appraisal and Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/infrastructure-planning-appraisal-and-development-msc>) |  |
| Innovation, Public Policy and Public Value MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mpa-innovation-public-policy-and-public-value>) |  |
| Integrated Machine Learning Systems MSc | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/integrated-machine-learning-systems-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Intellectual Property Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00018A>) |  |
| Intercultural Communication MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/intercultural-communication-ma>) |  |
| International Banking and Finance Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW00019A>) |  |
| International City Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/international-city-planning-msc>) |  |
| International Commercial Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001AA>) |  |
| International Development in the Americas MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/international-development-americas-msc>) |  |
| International Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001BA>) |  |
| International Public Policy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/international-public-policy-msc>) |  |
| International Real Estate and Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/international-real-estate-and-planning-msc>) |  |
| International Relations of the Americas MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/international-relations-americas-msc>) |  |
| Internet Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/internet-engineering-msc>) |  |
| Jewish Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/jewish-studies-ma>) |  |
| Jurisprudence and Legal Theory LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001CA>) |  |
| Knowledge, Information and Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-knowledge-information-and-data-science>) |  |
| Landscape Architecture MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/landscape-architecture-ma>) |  |
| Landscape Architecture MLA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/landscape-architecture-mla>) |  |
| Language Sciences: Development of Language and Speech MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-sciences-development-language-and-speech-msc>) |  |
| Language Sciences: Neuroscience of Language and Speech MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-sciences-neuroscience-language-and-speech-msc>) |  |
| Language Sciences: Principles of Language and Speech MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-sciences-principles-language-and-speech-msc>) |  |
| Language Sciences: Sign Language and Deaf Studies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-sciences-sign-language-and-deaf-studies-msc>) |  |
| Language Sciences: Technology of Language and Speech MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-sciences-technology-language-and-speech-msc>) |  |
| Language, Culture and History: Dutch Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-dutch-studies-ma>) |  |
| Language, Culture and History: French and Francophone Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-french-and-francophone-studies-ma>) |  |
| Language, Culture and History: German History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-german-history-ma>) |  |
| Language, Culture and History: German Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-german-studies-ma>) |  |
| Language, Culture and History: Hispanic Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-hispanic-studies-ma>) |  |
| Language, Culture and History: Italian Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-italian-studies-ma>) |  |
| Language, Culture and History: Scandinavian Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/language-culture-and-history-scandinavian-studies-ma>) |  |
| Latin American Studies: History, Politics and Society MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/latin-american-studies-history-politics-and-society-ma>) |  |
| Law and Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-and-finance-msc>) |  |
| Law and Social Justice LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001EA>) |  |
| Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm>) |  |
| Legal and Political Theory MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/legal-and-political-theory-ma>) |  |
| Library and Information Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/library-and-information-studies-ma>) |  |
| Light and Lighting MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-light-and-lighting>) |  |
| Linguistics (Phonology) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/linguistics-phonology-ma>) |  |
| Linguistics (Syntax) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/linguistics-syntax-ma>) |  |
| Linguistics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/linguistics-ma>) |  |
| Linguistics MPhil | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/linguistics-mphil>) |  |
| Literacy and Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/literacy-and-education-ma>) |  |
| Litigation and Dispute Resolution LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001GA>) |  |
| MA Linguistics (Computational Linguistics) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/linguistics-specialisation-computational-linguistics-ma-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MA Special and Inclusive Education (Autism) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ma-special-and-inclusive-education-autism>) |  |
| MA Special and Inclusive Education (Specific Learning Difficulties) | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ma-special-and-inclusive-education-specific-learning-difficulties>) |  |
| Machine Learning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/machine-learning-msc>) |  |
| Major Infrastructure Delivery MBA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/major-infrastructure-delivery-mba>) |  |
| Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/management-msc>) |  |
| Management of Complex Projects MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/management-complex-projects-msc>) |  |
| Management: Strategy, Finance and Technology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/management-strategy-finance-and-technology-msc>) |  |
| Manufacture and Commercialisation of Stem Cell and Gene Therapies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/manufacture-and-commercialisation-stem-cell-and-gene-therapies-msc>) |  |
| Manufacturing with Innovation and Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/manufacturing-innovation-and-entrepreneurship-msc>) |  |
| MArch Design for Performance and Interaction | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/march-design-performance-and-interaction>) |  |
| Marine Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/marine-engineering-msc>) |  |
| Maritime Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001HA>) |  |
| Marketing Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/marketing-science-msc>) |  |
| Material and Visual Culture MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/material-and-visual-culture-ma>) |  |
| Materials and Molecular Modelling MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/materials-and-molecular-modelling-msc>) |  |
| Materials for Energy and Environment MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/materials-energy-and-environment-msc>) |  |
| Mathematical Modelling MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mathematical-modelling-msc>) |  |
| Mathematics Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mathematics-education-ma>) |  |
| Mathematics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mathematics-msc>) |  |
| Mechanical Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mechanical-engineering-msc>) |  |
| Medical Anthropology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/medical-anthropology-msc>) |  |
| Medical Physics and Biomedical Engineering MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/medical-physics-and-biomedical-engineering-mres>) |  |
| Medical Robotics and Artificial Intelligence MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/medical-robotics-and-artificial-intelligence-msc>) |  |
| Medical Statistics and Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/medical-statistics-and-data-science-msc>) |  |
| Medieval and Renaissance Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/medieval-and-renaissance-studies-ma>) |  |
| Mental Health Sciences Research MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mental-health-sciences-research-msc>) |  |
| Migration, Politics and Society MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-global-migration>) |  |
| Modern European Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/modern-european-studies-ma>) |  |
| MSc Advanced Physiotherapy (Cardiorespiratory) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/advanced-physiotherapy-cardiorespiratory-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MSc Advanced Physiotherapy (Neurophysiotherapy) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/advanced-physiotherapy-neurophysiotherapy-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MSc Health in Urban Development | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/health-urban-development-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MSc Physiotherapy Studies (Cardiorespiratory) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/physiotherapy-studies-cardiorespiratory-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MSc Physiotherapy Studies (Neurophysiotherapy) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/physiotherapy-studies-neurophysiotherapy-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| MSc Physiotherapy Studies (Paediatrics) | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/physiotherapy-studies-paediatrics-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Musculoskeletal Science and Medical Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/musculoskeletal-science-and-medical-engineering-msc>) |  |
| Museum Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/museum-studies-ma>) |  |
| Museums and Galleries in Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/museums-and-galleries-education-ma>) |  |
| Music Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/music-education-ma>) |  |
| Nanotechnology and Regenerative Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/nanotechnology-and-regenerative-medicine-msc>) |  |
| Nanotechnology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/nanotechnology-msc>) |  |
| Naval Architecture MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/naval-architecture-msc>) |  |
| Neuroscience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/neuroscience-msc>) |  |
| Neurosurgery MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/neurosurgery-mres>) |  |
| Obesity and Clinical Nutrition MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-obesity-and-clinical-nutrition>) |  |
| Ophthalmology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ophthalmology-msc>) |  |
| Oral and Maxillofacial Surgery MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/oral-and-maxillofacial-surgery-msc>) |  |
| Oral Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/oral-medicine-msc>) |  |
| Oral Surgery (Advanced Training) MClinDent | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/oral-surgery-advanced-training-mclindent>) |  |
| Oral Surgery MClinDent | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/oral-surgery-mclindent>) |  |
| Organic Chemistry: Drug Discovery MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/organic-chemistry-drug-discovery-msc>) |  |
| Orthodontics (Advanced Training) MClinDent | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/orthodontics-advanced-training-mclindent>) |  |
| Orthoptics (pre-registration) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/orthoptics-pre-registration-msc>) |  |
| Paediatric Dentistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatric-dentistry-msc>) |  |
| Paediatrics and Child Health (Advanced Paediatrics) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatrics-and-child-health-advanced-paediatrics-msc>) |  |
| Paediatrics and Child Health (Community Child Health) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatrics-and-child-health-community-child-health-msc>) |  |
| Paediatrics and Child Health (Global Child Health) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatrics-and-child-health-global-child-health-msc>) |  |
| Paediatrics and Child Health (Molecular and Genomic Paediatrics) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatrics-and-child-health-molecular-and-genomic-paediatrics-msc>) |  |
| Paediatrics and Child Health: Intensive Care MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/paediatrics-and-child-health-intensive-care-msc>) |  |
| Pain Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-pain-management>) |  |
| Palaeoanthropology and Palaeolithic Archaeology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/palaeoanthropology-and-palaeolithic-archaeology-msc>) |  |
| People Analytics and Human-Centric Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-people-analytics-and-human-centric-management>) |  |
| Performing Arts Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/performing-arts-medicine-msc>) |  |
| Periodontology (Distance Learning) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/periodontology-distance-learning-msc>) |  |
| Periodontology MClinDent | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/periodontology-mclindent>) |  |
| Perioperative Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/perioperative-medicine-msc>) |  |
| Perioperative Medicine: Orthopaedics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/perioperative-medicine-msc?option=TMSMDS00451A>) |  |
| Pharmaceutical Formulation and Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/pharmaceutical-formulation-and-entrepreneurship-msc>) |  |
| Pharmaceutical Research MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/pharmaceutical-research-mres>) |  |
| Pharmaceutics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/pharmaceutics-msc>) |  |
| Philosophical Studies MPhil Stud | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophical-studies-mphil-stud>) |  |
| Philosophy MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophy-ma>) |  |
| Philosophy of Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophy-education-ma>) |  |
| Philosophy, Logic and Artificial Intelligence MASc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophy-logic-and-artificial-intelligence-masc>) |  |
| Philosophy, Politics and Economics of Health MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophy-politics-and-economics-health-ma>) |  |
| Philosophy, Public Policy and Social Change MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/philosophy-public-policy-and-social-change-ma>) |  |
| Photonic and Electronic Systems MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mres-photonic-and-electronic-systems>) |  |
| Physical Therapy in Musculoskeletal Healthcare and Rehabilitation MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physical-therapy-musculoskeletal-healthcare-and-rehabilitation-msc>) |  |
| Physics and Engineering in Medicine (Biomedical Engineering and Medical Imaging) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-and-engineering-medicine-msc?option=TMSENG00601A>) |  |
| Physics and Engineering in Medicine (by Distance Learning) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-and-engineering-medicine-distance-learning-msc>) |  |
| Physics and Engineering in Medicine (Radiation Physics IPEM Accredited) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-and-engineering-medicine-msc?option=TMSENG00602A>) |  |
| Physics and Engineering in Medicine (Radiation Physics) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-and-engineering-medicine-msc?option=TMSENG00603A>) |  |
| Physics and Engineering in Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-and-engineering-medicine-msc>) |  |
| Physics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/physics-msc>) |  |
| Policy Studies in Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/policy-studies-education-ma>) |  |
| Political Analysis (Russia and Eastern Europe) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/political-analysis-russia-and-eastern-europe-ma>) |  |
| Political Economy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/political-economy-msc>) |  |
| Political Sociology (Russia and Eastern Europe) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/political-sociology-russia-and-eastern-europe-ma>) |  |
| Population Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/population-health-msc>) |  |
| Power Systems Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/power-systems-engineering-msc>) |  |
| Precision Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/precision-medicine-msc>) |  |
| Primary Education (4–12) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/primary-education-4-12-ma>) |  |
| Principles of Conservation MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/principles-conservation-ma>) |  |
| Private Equity with Digital Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/private-equity-digital-finance-msc>) |  |
| Project and Enterprise Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/project-and-enterprise-management-msc>) |  |
| Prosperity, Innovation and Entrepreneurship MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/prosperity-innovation-and-entrepreneurship-msc>) |  |
| Prosperity, People and Planet MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/prosperity-people-and-planet-msc>) |  |
| Prosthodontics: Advanced Training MClinDent | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/prosthodontics-advanced-training-mclindent>) |  |
| Psychological Science of Mental Health and Wellbeing in Education MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/psychological-science-mental-health-and-wellbeing-education-msc>) |  |
| Psychological Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/psychological-sciences-msc>) |  |
| Psychology and Trauma (Adult) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/psychology-and-trauma-adult-msc>) |  |
| Psychology and Trauma (Child and Adolescent) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/psychology-and-trauma-child-and-adolescent-msc>) |  |
| Psychology of Education MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/psychology-education-msc>) |  |
| Public Health MPH | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/public-health-mph>) |  |
| Public History MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/public-history-ma>) |  |
| Public Law LLM | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/law-llm?option=TMLLAW0001IA>) |  |
| Public Management and Leadership MPA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/public-management-and-leadership-mpa>) |  |
| Public Policy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/public-policy-msc>) |  |
| Publishing MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/ma-publishing>) |  |
| Quantum Technologies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/quantum-technologies-msc>) |  |
| Real Estate Economics and Investment Analysis MSc | [官网](<https://www.ucl.ac.uk/prospective-students/graduate/taught-degrees/real-estate-economics-and-investment-analysis-msc-2026>) | Listed in the official 2027/28 directory as coming soon. The linked programme details are the official 2026/27 page until the new details are published; entry requirements and fees must not be carried forward. |
| Reception of the Classical World MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/reception-classical-world-ma>) |  |
| Rehabilitation Engineering and Assistive Technologies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/rehabilitation-engineering-and-assistive-technologies-msc>) |  |
| Remote Sensing and Environmental Mapping MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-remote-sensing-and-environmental-mapping>) |  |
| Reproductive Science and Women's Health MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/reproductive-science-and-womens-health-mres>) |  |
| Reproductive Science and Women's Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/reproductive-science-and-womens-health-msc>) |  |
| Respiratory Medicine MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/respiratory-medicine-msc>) |  |
| Responsible Finance and Alternative Assets MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/responsible-finance-and-alternative-assets-msc>) |  |
| Restorative Dental Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/restorative-dental-practice-msc>) |  |
| Risk and Disaster Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/risk-and-disaster-science-msc>) |  |
| Risk, Disaster and Resilience MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/risk-disaster-and-resilience-msc>) |  |
| Robotics and Artificial Intelligence MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/robotics-and-artificial-intelligence-msc>) |  |
| Russian and East European Literature and Culture MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/russian-and-east-european-literature-and-culture-ma>) |  |
| Russian and Post-Soviet Politics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/russian-and-post-soviet-politics-ma>) |  |
| Russian Studies MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/russian-studies-ma>) |  |
| Science Communication MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-communication-msc>) |  |
| Science Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-education-ma>) |  |
| Science, Technology and Society (Responsible Innovation) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-technology-and-society-msc?option=TMSMAP00191A>) |  |
| Science, Technology and Society (Warning Research) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-technology-and-society-msc?option=TMSMAP00192A>) |  |
| Science, Technology and Society MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-technology-and-society-msc>) |  |
| Science, Technology, Engineering and Public Policy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/science-technology-engineering-and-public-policy-msc>) |  |
| Scientific and Data Intensive Computing MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/scientific-and-data-intensive-computing-msc>) |  |
| Security Studies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/security-studies-msc>) |  |
| Situated Practice MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/situated-practice-ma>) |  |
| Smart Buildings and Digital Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/smart-buildings-and-digital-engineering-msc>) |  |
| Smart Energy and the Built Environment MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/smart-energy-and-built-environment-msc>) |  |
| Social and Cultural Anthropology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-and-cultural-anthropology-msc>) |  |
| Social and Geographic Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-and-geographic-data-science-msc>) |  |
| Social Cognition: Research and Applications MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-cognition-research-and-applications-msc>) |  |
| Social Development Practice MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-development-practice-msc>) |  |
| Social Epidemiology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-epidemiology-msc>) |  |
| Social Justice and Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-justice-and-education-ma>) |  |
| Social Policy and Evidence Synthesis MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-social-policy-evidence-synthesis>) |  |
| Social Policy and Quantitative Education Analysis MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-policy-and-quantitative-education-analysis-msc>) |  |
| Social Policy and Research Methods MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-social-policy-research-methods>) |  |
| Social Research Methods with Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-research-methods-data-science-msc>) |  |
| Social Research MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/social-research-mres>) |  |
| Sociology and Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sociology-and-data-science-msc>) |  |
| Sociology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sociology-msc>) |  |
| Sociology of Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sociology-education-ma>) |  |
| Software Systems Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/software-systems-engineering-msc>) |  |
| Space Science and Engineering: Space Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-space-science-and-engineering-space-science>) |  |
| Space Science and Engineering: Space Technology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/space-science-and-engineering-space-technology-msc>) |  |
| Space Syntax: Architecture and Cities MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/space-syntax-architecture-and-cities-msc>) |  |
| Spatial Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/spatial-planning-msc>) |  |
| Spatio-temporal Analytics and Big Data Mining MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/spatio-temporal-analytics-and-big-data-mining-msc>) |  |
| Special and Inclusive Education MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/special-and-inclusive-education-ma>) |  |
| Special Care Dentistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/special-care-dentistry-msc>) |  |
| Specific Learning Difficulties (Dyslexia) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/specific-learning-difficulties-dyslexia-ma>) |  |
| Speech and Language Therapy MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/speech-and-language-therapy-msc>) |  |
| Sports Medicine, Exercise and Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sports-medicine-exercise-and-health-msc>) |  |
| Statistics MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/statistics-msc>) |  |
| Strategic Accounting and Finance MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/strategic-accounting-and-finance-msc>) |  |
| Strategic Management and Leadership MBA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/mba-global-management>) |  |
| Strategic Management of Projects MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/strategic-management-projects-msc>) |  |
| Supply Chain Management for Healthcare MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/supply-chain-management-healthcare-msc>) |  |
| Surgical Sciences MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/surgical-sciences-msc>) |  |
| Sustainable Chemical Process Engineering: Advanced Chemical Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-chemical-process-engineering-advanced-chemical-engineering-msc>) |  |
| Sustainable Chemical Process Engineering: Advanced Chemical Engineering with Year in Industry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-chemical-process-engineering-advanced-chemical-engineering-msc?option=TMSENG00101A>) |  |
| Sustainable Chemical Process Engineering: Research MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-chemical-process-engineering-research-msc>) |  |
| Sustainable Chemical Process Engineering: Research with Year in Industry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-chemical-process-engineering-research-msc?option=TMSENG00831A>) |  |
| Sustainable Chemistry MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-chemistry-msc>) |  |
| Sustainable Resources: Economics, Policy and Transitions MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-resources-economics-policy-and-transitions-msc>) |  |
| Sustainable Structural Engineering MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-structural-engineering-msc>) |  |
| Sustainable Urbanism MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/sustainable-urbanism-msc>) |  |
| Synthetic Biology MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/synthetic-biology-mres>) |  |
| Systems Engineering for the Internet of Things MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/systems-engineering-internet-things-msc>) |  |
| Systems Engineering Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/systems-engineering-management-msc>) |  |
| Teaching of English to Speakers of Other Languages (In-Service) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/teaching-english-speakers-other-languages-service-ma>) |  |
| Teaching of English to Speakers of Other Languages: Pre-Service MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/teaching-english-speakers-other-languages-pre-service-ma>) |  |
| Technology Management MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/msc-technology-management>) |  |
| Telecommunications (IGDP) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/telecommunications-igdp-msc>) |  |
| Telecommunications MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/telecommunications-mres>) |  |
| Telecommunications MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/telecommunications-msc>) |  |
| Telecommunications with Business MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/telecommunications-business-msc>) |  |
| The Politics and Economics of Eastern Europe MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/politics-and-economics-eastern-europe-mres>) |  |
| Theoretical Psychoanalytic Studies: Non-Clinical MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/theoretical-psychoanalytic-studies-non-clinical-msc>) |  |
| Translation (Translation and Culture) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-ma?option=TMAART00302A>) |  |
| Translation (Translation Studies) MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-ma?option=TMAART00301A>) |  |
| Translation and Technology (Audiovisual) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-and-technology-msc?option=TMSART00033A>) |  |
| Translation and Technology (Interpreting) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-and-technology-msc?option=TMSART00032A>) |  |
| Translation and Technology (Scientific, Technical and Medical) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-and-technology-msc?option=TMSART00031A>) |  |
| Translation and Technology MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-and-technology-msc>) |  |
| Translation MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translation-ma>) |  |
| Translational Neuroscience MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/translational-neuroscience-mres>) |  |
| Transport and City Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/transport-and-city-planning-msc>) |  |
| Transport and Mobility Systems MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/transport-and-mobility-systems-msc>) |  |
| United States Studies: History and Politics MA | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/united-states-studies-history-and-politics-ma>) |  |
| Urban and Spatial Data Science MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-and-spatial-data-science-msc>) |  |
| Urban Design and City Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-design-and-city-planning-msc>) |  |
| Urban Design MArch | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-design-march>) |  |
| Urban Development Planning MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-development-planning-msc>) |  |
| Urban Economic Development MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-economic-development-msc>) |  |
| Urban Regeneration MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-regeneration-msc>) |  |
| Urban Spatial Science (Degree Apprenticeship) MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-spatial-science-degree-apprenticeship-msc>) |  |
| Urban Studies MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-studies-msc>) |  |
| Urban Sustainability and Resilience MRes | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/urban-sustainability-and-resilience-mres>) |  |
| Wireless and Optical Communications MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/wireless-and-optical-communications-msc>) |  |
| Women's Health MSc | [官网](<https://www.ucl.ac.uk/study/prospective-students/graduate/courses/womens-health-msc>) |  |

### 新加坡国立大学 · National University of Singapore (NUS)

[官网目录](<https://study.nus.edu.sg/programme>)

| 项目/方向 | 来源 | 申请限制或年度说明 |
| --- | --- | --- |
| Duke-NUS Master of International Translational Medicine | [官网](<https://www.duke-nus.edu.sg/admissions/masters/mitm>) |  |
| Executive Master in AI and Digital Transformation | [官网](<https://www.aidf.nus.edu.sg/executive-master-in-ai-and-digital-transformation/>) |  |
| Executive Master in Healthcare Leadership and Management | [官网](<https://www.duke-nus.edu.sg/sdghi/asianheal/executive-master>) |  |
| Executive MSc in Management | [官网](<https://emim.nus.edu.sg/>) |  |
| LLM (Asian Legal Studies) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (Corporate and Financial Services Law) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (Intellectual Property and Technology Law) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (International and Comparative Law) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (International Arbitration and Dispute Resolution) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (International Business Law) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| LLM (Maritime Law) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| MA (Applied and Public History) | [官网](<https://fass.nus.edu.sg/hist/maph/>) |  |
| MA (Architectural Conservation) | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-arts-in-architectural-conservation/>) |  |
| MA (Arts and Cultural Entrepreneurship) | [官网](<https://fass.nus.edu.sg/cnm/ace-master>) |  |
| MA (Asian and Global History) | [官网](<https://fass.nus.edu.sg/hist/magh/>) |  |
| MA (Chinese Culture and Language) | [官网](<https://fass.nus.edu.sg/cs/masters-coursework/>) |  |
| MA (Contemporary Southeast Asia) | [官网](<https://fass.nus.edu.sg/sea/masters-by-coursework/>) |  |
| MA (English Communication Teaching) | [官网](<https://www.nus.edu.sg/celc/ma-in-ect/>) |  |
| MA (English Language and Linguistics) | [官网](<https://fass.nus.edu.sg/elts/ma-by-coursework-el/>) |  |
| MA (Global Sociology and Anthropology) | [官网](<https://fass.nus.edu.sg/socanth/graduate-coursework-programme-master-of-arts-global-sociology-and-anthropology/#:~:text=The%20Master%20of%20Arts%20(Global,and%20Anthropological%20theories%20and%20methods.>) |  |
| MA (History) NUS-LSE Double Degree Programme | [官网](<https://fass.nus.edu.sg/hist/ma-ddp-lse/>) |  |
| MA (Japanese Visual Cultures) | [官网](<https://fass.nus.edu.sg/jps/majvc/>) |  |
| MA (Literary Studies) | [官网](<https://fass.nus.edu.sg/elts/ma-by-coursework-en/>) |  |
| MA (Theatre and Performance Studies) | [官网](<https://fass.nus.edu.sg/elts/ma-by-coursework-tps/>) |  |
| MA (Urban Design) | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-arts-in-urban-design/>) |  |
| MA by Research (Architecture) | [官网](<https://cde.nus.edu.sg/arch/programmes/maarchbyresearch-phdbyresearch/>) |  |
| MA by Research (Chinese Studies) | [官网](<https://fass.nus.edu.sg/cs/masters-research>) |  |
| MA by Research (Communications and New Media) | [官网](<https://fass.nus.edu.sg/cnm/>) |  |
| MA by Research (English Language and Linguistics) | [官网](<https://fass.nus.edu.sg/elts/ma-by-research-el/>) |  |
| MA by Research (English Literature) | [官网](<https://fass.nus.edu.sg/elts/ma-by-research-en/>) |  |
| MA by Research (History) | [官网](<https://fass.nus.edu.sg/hist/masters-by-research/>) |  |
| MA by Research (Industrial Design) | [官网](<https://cde.nus.edu.sg/did/postgraduate/>) |  |
| MA by Research (Japanese Studies) | [官网](<https://fass.nus.edu.sg/jps/masters-phd>) |  |
| MA by Research (Malay Studies) | [官网](<https://fass.nus.edu.sg/mls/masters/>) |  |
| MA by Research (Philosophy) | [官网](<https://fass.nus.edu.sg/philo/>) |  |
| MA by Research (South Asian Studies) | [官网](<https://fass.nus.edu.sg/sas/masters-by-research/>) |  |
| MA by Research (Southeast Asian Studies) | [官网](<https://fass.nus.edu.sg/sea/>) |  |
| MA by Research (Theatre and Performance Studies) | [官网](<https://fass.nus.edu.sg/elts/ma-by-research-ts/>) |  |
| Master in International Affairs | [官网](<https://lkyspp.nus.edu.sg/graduate-programmes/master-in-international-affairs-mia>) |  |
| Master in Patient Safety and Healthcare Quality | [官网](<https://www.duke-nus.edu.sg/cll/allcourses/master-s-in-patient-safety-and-healthcare-quality>) |  |
| Master in Public Administration | [官网](<https://lkyspp.nus.edu.sg/graduate-programmes/master-in-public-administration-mpa>) |  |
| Master in Public Administration and Management (Chinese) | [官网](<https://lkyspp.nus.edu.sg/graduate-programmes/mpam>) |  |
| Master in Public Policy | [官网](<https://lkyspp.nus.edu.sg/graduate-programmes/master-in-public-policy-mpp>) |  |
| Master of Architecture | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-architecture/>) |  |
| Master of Audio Arts and Sciences | [官网](<https://www.ystmusic.nus.edu.sg/programmes-master-of-audio-arts-and-sciences/>) |  |
| Master of Cities | [官网](<https://cde.nus.edu.sg/nuscities/master-of-cities/>) |  |
| Master of Clinical Investigation | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/master-of-clinical-investigation/>) |  |
| Master of Clinical Mental Health and Psychotherapy | [官网](<https://medicine.nus.edu.sg/nmsc/mcmhp/>) |  |
| Master of Communication | [官网](<https://fass.nus.edu.sg/cnm/master-of-communication/>) |  |
| Master of Community Health | [官网](<https://medicine.nus.edu.sg/nursing/education-admissions/postgraduate/masters/master-of-community-health/>) |  |
| Master of Computing | [官网](<https://www.comp.nus.edu.sg/programmes/#graduate>) |  |
| Master of Computing (Artificial Intelligence) | [官网](<https://www.comp.nus.edu.sg/programmes/#graduate>) |  |
| Master of Dental Surgery | [官网](<https://www.dentistry.nus.edu.sg/gs/prospective-graduate-students/>) |  |
| Master of Design in Integrated Design | [官网](<https://cde.nus.edu.sg/did/mdes/>) |  |
| Master of Economics | [官网](<https://fass.nus.edu.sg/ecs/master-of-economics/>) |  |
| Master of Landscape Architecture | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-landscape-architecture/>) |  |
| Master of Laws (LLM) | [官网](<https://law1a.nus.edu.sg/admissions/llm.html>) |  |
| Master of Music | [官网](<https://www.ystmusic.nus.edu.sg/programmes-master-of-music/>) |  |
| Master of Music Leadership | [官网](<https://www.ystmusic.nus.edu.sg/musicleaders/>) |  |
| Master of Nursing | [官网](<https://medicine.nus.edu.sg/nursing/education-admissions/postgraduate/masters/master-of-nursing/how-to-apply/>) |  |
| Master of Pharmacy (Clinical Pharmacy) | [官网](<https://pharmacy.nus.edu.sg/study/postgraduate-programmes/master-of-pharmacy-clinical-pharmacy-programme/>) |  |
| Master of Psychology (Clinical) | [官网](<https://fass.nus.edu.sg/psy/master-of-psychology-clinical/>) |  |
| Master of Public Health | [官网](<https://sph.nus.edu.sg/education/mph/>) |  |
| Master of Social Work | [官网](<https://fass.nus.edu.sg/swk/master-of-social-work-coursework/>) |  |
| Master of Urban Planning | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-urban-planning/>) |  |
| MEng by Research (Biomedical Engineering) | [官网](<https://cde.nus.edu.sg/bme/graduate-research-programmes/>) |  |
| MEng by Research (Chemical and Biomolecular Engineering) | [官网](<https://cde.nus.edu.sg/chbe/research-degrees-meng-phd-engd/>) |  |
| MEng by Research (Civil and Environmental Engineering) | [官网](<https://cde.nus.edu.sg/cee/graduate/research-based-programmes/>) |  |
| MEng by Research (Electrical and Computer Engineering) | [官网](<https://cde.nus.edu.sg/ece/graduate/research-based-programmes/phd-m-eng/>) |  |
| MEng by Research (Industrial Systems Engineering and Management) | [官网](<https://cde.nus.edu.sg/isem/graduate/research-degrees/>) |  |
| MEng by Research (Materials Science and Engineering) | [官网](<https://cde.nus.edu.sg/mse/graduates/master-of-engineering-meng-doctor-of-philosophy-phd/>) |  |
| MEng by Research (Mechanical Engineering) | [官网](<https://cde.nus.edu.sg/me/graduate/research-degrees/>) |  |
| MSc (Accounting and Financial Analytics) | [官网](<https://mscacc.nus.edu.sg/>) |  |
| MSc (AI for Science) | [官网](<https://www.physics.nus.edu.sg/student/msc-ai-for-science/>) |  |
| MSc (Applied Biomedicine) | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/msc-in-applied-biomedicine/>) |  |
| MSc (Applied Geographic Information Systems) | [官网](<https://fass.nus.edu.sg/geog/msc-in-applied-gis/>) |  |
| MSc (Artificial Intelligence and Innovation) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-(artificial-intelligence-innovation)>) |  |
| MSc (Audiology) | [官网](<https://blog.nus.edu.sg/audiology/>) |  |
| MSc (Behavioural and Implementation Sciences in Health) | [官网](<https://medicine.nus.edu.sg/bisi/master-of-science-in-behavioural-and-implementation-sciences-in-health/>) |  |
| MSc (Biodiversity Conservation and Sustainability) | [官网](<https://www.dbs.nus.edu.sg/education/graduates/masters-by-coursework/biodiversity-conservation-sustainability/>) |  |
| MSc (Biomedical Engineering) | [官网](<https://cde.nus.edu.sg/bme/master-of-science-msc-in-biomedical-engineering/>) |  |
| MSc (Biomedical Informatics) | [官网](<https://medicine.nus.edu.sg/dbmi/msc-in-biomedical-informatics-coursework/>) |  |
| MSc (Biotechnology) | [官网](<https://www.dbs.nus.edu.sg/education/graduates/masters-by-coursework/biotechnology/>) |  |
| MSc (Building Performance and Sustainability) | [官网](<https://cde.nus.edu.sg/dbe/graduate/msc-building-performance-and-sustainability/>) |  |
| MSc (Business Analytics) | [官网](<https://msba.nus.edu.sg/>) |  |
| MSc (Chemical Engineering) | [官网](<https://cde.nus.edu.sg/chbe/masters-of-science-chemical-engineering/>) |  |
| MSc (Chemical Sciences) | [官网](<https://chemistry.nus.edu.sg/education/graduate/msc-in-chemical-sciences/>) |  |
| MSc (Civil Engineering) | [官网](<https://cde.nus.edu.sg/cee/graduate/coursework-based-programmes/msc-ce/>) |  |
| MSc (Climate Change and Sustainability) | [官网](<https://fass.nus.edu.sg/geog/graduate-programme-in-climate-change-and-sustainability/msc-in-climate-change-and-sustainability/>) |  |
| MSc (Computer Engineering) | [官网](<https://cde.nus.edu.sg/ece/graduate/msc-computer-engineering/>) |  |
| MSc (Critical Care Nursing) | [官网](<https://medicine.nus.edu.sg/nursing/education-programmes/postgraduate/masters/master-of-science-critical-care-nursing/>) |  |
| MSc (Data Science and Machine Learning) | [官网](<https://www.math.nus.edu.sg/cdsml/ms-dsml/dsml-prospective-students/>) |  |
| MSc (Data Science for Sustainability) | [官网](<https://www.stat.nus.edu.sg/prospective-students/graduate-programme/msc-in-data-science-for-sustainability/>) |  |
| MSc (Digital Financial Technology) | [官网](<https://www.comp.nus.edu.sg/programmes/pg/mdft/>) |  |
| MSc (Electrical Engineering) | [官网](<https://cde.nus.edu.sg/ece/graduate/msc-electrical-engineering/>) |  |
| MSc (Energy Systems) | [官网](<https://cde.nus.edu.sg/chbe/masters-of-science-energy-systems/>) |  |
| MSc (Engineering Design and Innovation) | [官网](<https://cde.nus.edu.sg/edic/msc/>) |  |
| MSc (Environmental Engineering) | [官网](<https://cde.nus.edu.sg/cee/graduate/coursework-based-programmes/msc-eve/>) |  |
| MSc (Environmental Management) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-(environmental-management)>) |  |
| MSc (Finance) | [官网](<https://mscfin.nus.edu.sg/>) |  |
| MSc (Financial Engineering) | [官网](<https://rmi.nus.edu.sg/mfe-program/introduction/>) |  |
| MSc (Food Science and Human Nutrition) | [官网](<https://www.fst.nus.edu.sg/education/postgraduate-programme/admission-information/msc-in-food-science-human-nutrition/>) |  |
| MSc (Forensic Science) | [官网](<https://www.dbs.nus.edu.sg/education/master-of-science-in-forensic-science/>) |  |
| MSc (Health Economics and Outcomes Research) | [官网](<https://sph.nus.edu.sg/education/mscheor/>) |  |
| MSc (Human Capital Management and Analytics) | [官网](<https://mschcma.nus.edu.sg/>) |  |
| MSc (Human Potential and Performance) | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/msc-in-human-potential-and-performance/>) |  |
| MSc (Industrial and Systems Engineering) | [官网](<https://cde.nus.edu.sg/isem/graduate/coursework/masters-of-science-industrial-and-systems-engineering-programme/>) |  |
| MSc (Infection Prevention and Control) | [官网](<https://medicine.nus.edu.sg/nursing/education-programmes/postgraduate/masters/master-of-science-infection-prevention-and-control/>) |  |
| MSc (Infectious Disease Emergencies) | [官网](<https://medicine.nus.edu.sg/cider/education/msc-infectious-disease-emergencies/>) |  |
| MSc (Integrated Sustainable Design) | [官网](<https://cde.nus.edu.sg/arch/programmes/master-of-science-integrated-sustainable-design/>) |  |
| MSc (Management + CEMS MIM) | [官网](<https://mim.nus.edu.sg/cems-mim/>) |  |
| MSc (Management of Technology and Innovation) | [官网](<https://cde.nus.edu.sg/isem/masters-of-science-management-of-technology-and-innovation-programme/>) |  |
| MSc (Management) | [官网](<https://mim.nus.edu.sg/>) |  |
| MSc (Maritime Technology and Management) | [官网](<https://cde.nus.edu.sg/isem/graduate/coursework/masters-of-science-maritime-technology-management-programme/>) |  |
| MSc (Marketing Analytics and Insights + CEMS MIM) | [官网](<https://mscmarketing.nus.edu.sg/cems-mim/>) |  |
| MSc (Marketing Analytics and Insights) | [官网](<https://mscmarketing.nus.edu.sg/>) |  |
| MSc (Materials for Energy Innovation and Sustainability) | [官网](<https://cde.nus.edu.sg/mse/graduates/master-of-science-msc-energy-and-sustainability/>) |  |
| MSc (Materials Science and Engineering) | [官网](<https://cde.nus.edu.sg/mse/graduates/master-of-science-msc/>) |  |
| MSc (Mathematics) | [官网](<https://www.math.nus.edu.sg/pg/msc-cwk/>) |  |
| MSc (Mechanical Engineering) | [官网](<https://cde.nus.edu.sg/me/graduate/msc-me/>) |  |
| MSc (Medical Pharmacology) | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/msc-in-medical-pharmacology/>) |  |
| MSc (Nutrition and Lifestyle Medicine) | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/msc-in-nutrition-and-lifestyle-medicine/>) |  |
| MSc (Pharmaceutical Science and Technology) | [官网](<https://pharmacy.nus.edu.sg/study/postgraduate-programmes/msc-pharmaceutical-science-technology-programme/>) |  |
| MSc (Physics for Technology) | [官网](<https://www.physics.nus.edu.sg/student/master-in-physics-technology/>) |  |
| MSc (Physics) | [官网](<https://www.physics.nus.edu.sg/student/master-of-science-by-coursework/>) |  |
| MSc (Precision Health and Medicine) | [官网](<https://medicine.nus.edu.sg/bch/msc-phm/>) |  |
| MSc (Project Management) | [官网](<https://cde.nus.edu.sg/dbe/graduate/msc-project-management/>) |  |
| MSc (Quantitative Finance) | [官网](<https://www.math.nus.edu.sg/graduates/mqf/>) |  |
| MSc (Real Estate) | [官网](<https://mscre.nus.edu.sg/>) |  |
| MSc (Robotics) | [官网](<https://cde.nus.edu.sg/me/graduate/msc-robotics/>) |  |
| MSc (Safety, Health and Environmental Technology) | [官网](<https://cde.nus.edu.sg/chbe/masters-of-science-safety-health-environmental-technology/>) |  |
| MSc (Semiconductor Technology and Operations) | [官网](<https://cde.nus.edu.sg/ece/graduate/msc_sto/>) |  |
| MSc (Smart Industries and Digital Transformation) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-(smart-industries-and-digital-transformation)>) |  |
| MSc (Social Analytics and AI) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-(social-analytics-and-ai)>) |  |
| MSc (Social Impact & Nonprofit Leadership) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-(social-impact---nonprofit-leadership)>) |  |
| MSc (Speech and Language Pathology) | [官网](<https://medicine.nus.edu.sg/dgms/SLP/home.html>) |  |
| MSc (Statistics) | [官网](<https://www.stat.nus.edu.sg/prospective-students/graduate-programme/msc_in_statistics/>) |  |
| MSc (Strategic Analysis and Innovation) | [官网](<https://mscstrategy.nus.edu.sg/>) |  |
| MSc (Supply Chain Management) | [官网](<https://cde.nus.edu.sg/isem/graduate/coursework/masters-of-science-supply-chain-management-programme/>) |  |
| MSc (Sustainable and Green Finance) | [官网](<https://msgfin.nus.edu.sg/>) |  |
| MSc (Sustainable Chemistry for Energy and Environment) | [官网](<https://chemistry.nus.edu.sg/education/graduate/msc-sce/>) |  |
| MSc (Sustainable Healthcare) | [官网](<https://medicine.nus.edu.sg/cosm/education/msc/>) |  |
| MSc (Venture Creation) | [官网](<https://scale.nus.edu.sg/programmes/graduate/msc-in-venture-creation>) |  |
| MSc by Research (Built Environment) | [官网](<https://cde.nus.edu.sg/dbe/graduate/phd-msc-building/>) |  |
| MSc by Research (Chemistry) | [官网](<https://chemistry.nus.edu.sg/education/graduate/>) |  |
| MSc by Research (Dentistry) | [官网](<https://www.dentistry.nus.edu.sg/research/gdr/#msc>) |  |
| MSc by Research (Geography) | [官网](<https://fass.nus.edu.sg/geog/application/>) |  |
| MSc by Research (Medicine) | [官网](<https://medicine.nus.edu.sg/graduatestudies/education/master-of-science/>) |  |
| MSc by Research (Nursing) | [官网](<https://medicine.nus.edu.sg/nursing/education-programmes/postgraduate/masters/master-of-science-nursing/>) |  |
| MSc by Research (Pharmacy and Pharmaceutical Sciences) | [官网](<https://pharmacy.nus.edu.sg/study/postgraduate-programmes/phd-and-msc-programmes/>) |  |
| MSc by Research (Physics) | [官网](<https://www.physics.nus.edu.sg/student/prospective-master-of-science-by-research/>) |  |
| MSc by Research (Public Health) | [官网](<https://sph.nus.edu.sg/education/grp/>) |  |
| MSocSc (Geopolitics of South Asia) | [官网](<https://fass.nus.edu.sg/sas/masters-by-coursework/>) |  |
| MSocSc by Research (Economics) | [官网](<https://fass.nus.edu.sg/ecs/master-of-social-sciences-research/>) |  |
| MSocSc by Research (Geography) | [官网](<https://fass.nus.edu.sg/geog/graduate-introduction/>) |  |
| MSocSc by Research (Political Science) | [官网](<https://fass.nus.edu.sg/pol/>) |  |
| MSocSc by Research (Psychology) | [官网](<http://www.fas.nus.edu.sg/psy/>) |  |
| MSocSc by Research (Social Work) | [官网](<https://fass.nus.edu.sg/swk/master-of-social-sciences-research>) |  |
| MSocSc by Research (Sociology) | [官网](<https://fass.nus.edu.sg/socanth/>) |  |
| MTech (Artificial Intelligence Systems) | [官网](<https://www.iss.nus.edu.sg/graduate-programmes/programme/detail/master-of-technology-in-artificial-intelligence-systems>) |  |
| MTech (Digital Leadership) | [官网](<https://www.iss.nus.edu.sg/graduate-programmes/programme/detail/master-of-technology-in-digital-leadership>) |  |
| MTech (Enterprise Business Analytics) | [官网](<https://www.iss.nus.edu.sg/graduate-programmes/programme/detail/master-of-technology-in-enterprise-business-analytics>) |  |
| MTech (Software Engineering) | [官网](<https://www.iss.nus.edu.sg/graduate-programmes/programme/detail/master-of-technology-in-software-engineering>) |  |
| NUS Executive MBA (Chinese) | [官网](<https://embac.nus.edu.sg/>) |  |
| NUS Executive MBA (English) | [官网](<https://emba.nus.edu.sg/>) |  |
| NUS MBA | [官网](<https://mba.nus.edu.sg/>) |  |
| NUS-HEC MBA | [官网](<https://mba.nus.edu.sg/>) |  |
| NUS-Peking University MBA | [官网](<https://mba.nus.edu.sg/>) |  |
| NUS-SJTU MSc (Quantitative Finance) | [官网](<https://www.math.nus.edu.sg/pg/nus-sjtu-mqf/prospective-students/>) |  |
| TUM-NUS MSc (Industrial Chemistry) | [官网](<https://tum-asia.edu.sg/graduate-studies/master-industrial-chemistry/>) |  |
| UCLA-NUS Executive MBA | [官网](<https://ucla.nus.edu.sg/>) |  |
