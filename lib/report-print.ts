import type { Report, QuestionCard } from "./types";
import { questionGroups, documentFilename } from "./document-format";
import { escapeHtml as h } from "./core";
export function currentReportHtml(r: Report) {
  const groups = questionGroups(r),
    flow = r.interviewFlow!;
  const text = (s: string) => h(s).replace(/\n/g, "<br>");
  const blocks = groups
    .map(
      (g) =>
        `<div class="doc-block" data-key="${h(g.id)}" data-toc="1"><h2>${h(g.title)}</h2>${g.questions[0] ? "" : ""}</div>` +
        g.questions
          .map((q, i) => {
            const a = q as QuestionCard,
              heading = `<div class="doc-block" data-key="question-${h(q.id)}" data-toc="2"><h3>${i + 1}. ${h(q.title ?? q.zh)}</h3><p>${text(q.zh)}</p>${q.en && q.en !== q.zh ? `<p class="muted">${text(q.en)}</p>` : ""}</div>`;
            if (r.productType === "summary") return heading;
            if (a.points?.length)
              return (
                heading +
                `<div class="doc-block"><h4>论述思路</h4><p>1. ${text(a.points[0].zh)}</p></div>` +
                a.points
                  .slice(1)
                  .map(
                    (p, j) =>
                      `<div class="doc-block"><p>${j + 2}. ${text(p.zh)}</p></div>`,
                  )
                  .join("") +
                `<div class="doc-block"><h4>英文表达要点</h4><p>1. ${text(a.points[0].en)}</p></div>` +
                a.points
                  .slice(1)
                  .map(
                    (p, j) =>
                      `<div class="doc-block"><p>${j + 2}. ${text(p.en)}</p></div>`,
                  )
                  .join("")
              );
            const answer = (s: string, label: string) =>
              s
                .split(/\n+/)
                .filter(Boolean)
                .map(
                  (p, j) =>
                    `<div class="doc-block">${j === 0 ? `<h4>${label}</h4>` : ""}<p>${text(p)}</p></div>`,
                )
                .join("");
            return (
              heading +
              answer(
                a.english,
                a.answerMode === "written" ? "解答 / Solution" : "英文回答",
              ) +
              answer(a.chinese, "中文对照")
            );
          })
          .join(""),
    )
    .join("");
  const script = String.raw`(async()=>{await document.fonts.ready;const root=document.querySelector('#document');const button=document.querySelector('#print');const ruler=document.createElement('div');ruler.style.height='252mm';document.body.append(ruler);const height=ruler.getBoundingClientRect().height;ruler.remove();const makePage=()=>{const p=document.createElement('section');p.className='doc-page';return p};const fits=p=>p.scrollHeight<=height+1;const cover=makePage();cover.classList.add('cover');cover.innerHTML=document.querySelector('#cover-source').innerHTML;const flow=makePage();flow.innerHTML=document.querySelector('#flow-source').innerHTML;root.append(flow);if(!fits(flow)){flow.remove();button.textContent='流程超过一页，请运营者概括后重新导出';return;}flow.remove();const pages=[];let page=makePage();root.append(page);pages.push(page);const entries=[];const source=[...document.querySelectorAll('#body-source > .doc-block')];for(let i=0;i<source.length;i++){const item=source[i].cloneNode(true);page.append(item);let reserve=0;if(item.dataset.toc){const next=source[i+1];if(next){const check=next.cloneNode(true);page.append(check);reserve=check.getBoundingClientRect().height;if(check.dataset.toc&&source[i+2]){const following=source[i+2].cloneNode(true);page.append(following);reserve+=following.getBoundingClientRect().height;following.remove();}check.remove();}}if(!fits(page)||reserve&&page.getBoundingClientRect().bottom-item.getBoundingClientRect().bottom<reserve+28){item.remove();if(!page.children.length){button.textContent='单段内容超过页面，请运营者调整后导出';return;}page=makePage();root.append(page);pages.push(page);page.append(item);if(!fits(page)){button.textContent='正文段落超过页面，请运营者调整后导出';return;}}if(item.dataset.key){item.id=item.dataset.key;entries.push({key:item.id,title:item.querySelector('h2,h3').textContent,level:item.dataset.toc,page:pages.length-1});}}pages.forEach(p=>p.remove());const tocPages=[];let toc=makePage();toc.innerHTML='<h2>目录</h2>';root.append(toc);tocPages.push(toc);const allEntries=[{key:'interview-flow',title:'面试流程',level:'1',page:-1},...entries];for(const e of allEntries){const row=document.createElement('a');row.href='#'+e.key;row.className='toc-row toc-level-'+e.level;const title=document.createElement('span');title.textContent=e.title;const number=document.createElement('span');number.className='toc-number';row.append(title,number);toc.append(row);if(!fits(toc)){row.remove();toc=makePage();root.append(toc);tocPages.push(toc);toc.append(row);}}let n=0;tocPages.forEach(p=>p.querySelectorAll('.toc-number').forEach(el=>{const e=allEntries[n++];el.textContent=String(e.page===-1?tocPages.length+2:tocPages.length+3+e.page)}));flow.querySelector('h2').id='interview-flow';const all=[cover,...tocPages,flow,...pages];root.replaceChildren(...all);all.forEach((p,i)=>{const footer=document.createElement('footer');footer.textContent=String(i+1);p.append(footer);});document.querySelectorAll('.source-only').forEach(p=>p.remove());button.disabled=false;button.textContent='打印 / 另存 PDF';window.__reportPages=all.length;window.__reportReady=true;})().catch(()=>{document.querySelector('#print').textContent='排版未完成，请刷新重试'});`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${h(documentFilename(r).replace(/\.pdf$/, ""))}</title><style>@page{size:A4;margin:22mm 20mm 23mm}*{box-sizing:border-box}body{font:10.5pt/17pt "PingFang SC","Microsoft YaHei",Arial,sans-serif;color:#252c36;background:#eee;margin:24px}#document{width:170mm;margin:auto}.doc-page{height:252mm;padding-bottom:24pt;position:relative;background:white;break-after:page}.doc-page:last-child{break-after:auto}h1,h2,h3,h4{color:#193e5b;line-height:1.4;margin:0 0 10pt}h1{font-size:28pt}h2{font-size:17pt;margin-top:10pt}h3{font-size:10.5pt;margin-top:12pt}h4{font-size:9.5pt;margin-top:8pt}p{margin:0 0 10pt;overflow-wrap:anywhere}.muted{color:#707986}.cover{padding-top:45mm}.doc-block{display:flow-root}.doc-page footer{position:absolute;bottom:0;left:0;right:0;text-align:right;border-top:1px solid #d7dfe5;color:#707986;font-size:8pt}.toc-row{display:flex;gap:12pt;justify-content:space-between;text-decoration:none;color:inherit;font-size:9pt;line-height:14pt;margin:2pt 0}.toc-level-2{padding-left:12pt;font-size:8.5pt;line-height:12pt}.toc-number{flex:none}.source-only{display:none}button{display:block;margin:0 auto 20px;padding:10px 18px}@media screen{.doc-page{margin-bottom:24px;box-shadow:0 1px 8px #ccc;padding-left:0;padding-right:0}}@media print{body{background:white;margin:0}button{display:none}#document{margin:0;width:170mm}.doc-page{margin:0;box-shadow:none}}</style></head><body><button id="print" disabled onclick="window.print()">正在排版…</button><main id="document"></main><div class="source-only" id="cover-source"><p class="muted">${h(r.programmeLabel ?? "")}</p><h1>${r.productType === "summary" ? "面试总结" : "面试准备"}</h1></div><div class="source-only" id="flow-source"><h2>面试流程</h2><p>${text(flow.overview)}</p><h4>笔试情况：${r.writtenExam?.status === "present" ? "有笔试" : "无笔试"}</h4>${flow.steps.map((s, i) => `<h3>${i + 1}. ${h(s.title)}</h3><p>${text(s.description)}</p>`).join("")}${flow.variations.map((v) => `<p>${text(v)}</p>`).join("")}</div><div class="source-only" id="body-source">${blocks}</div><script>${script}</script></body></html>`;
}
