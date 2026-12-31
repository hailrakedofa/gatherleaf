/* Gatherleaf | MIT. Browser global + Node/CommonJS; no dependencies. */
(function (root, make) {
  const api = make();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Gatherleaf = api;
})(globalThis, function () {
  "use strict";
  const FORMAT = "gatherleaf/1";
  const KEY = /^[a-z0-9][a-z0-9-]{0,63}$/;
  const limits = { chars: 1_000_000, sourceCount: 128, blocks: 4000, bytes: 12 * 1024 * 1024, notes: 250 };
  const fail = m => { throw Error(m); };
  const must = (condition, msg) => condition || fail(msg);
  const str = (s,n) => typeof s === "string" && s.length <= n;
  const text = (s,n,label) => must(str(s,n) && s.trim().length && !s.includes("\u0000"), "Invalid " + label + ".");
  function label(s,n,name){text(s,n,name);must(!/[\x00-\x1f\x7f\u2028\u2029]/.test(s),"Invalid "+name+": use a single line.");}
  const id = (s,label) => must(typeof s === "string" && KEY.test(s),"Invalid " + label + ": use 1–64 lowercase letters, digits or hyphens.");
  const eq = (a,b) => a && b && a.title === b.title && a.body === b.body;
  const ref = row => row.source + "/" + row.key;
  const slug = name => String(name).normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,64).replace(/-$/,"");
  function workspace(title) { label(title,180,"workspace title"); return {format:FORMAT,title:title.trim(),sources:[],outline:[]}; }
  function checkBlock(b) { must(b && typeof b === "object","Invalid section."); label(b.title,300,"section title"); must(str(b.body,limits.chars) && !b.body.includes("\u0000"),"Invalid section text."); }
  function sourceShape(s) { id(s.id,"source key"); label(s.name,255,"source name"); must([0,1,2,3].includes(s.level),"Invalid heading level."); must(Array.isArray(s.sections) && s.sections.length && s.sections.length<=limits.blocks,"Invalid source sections."); const keys=new Set(); for(const b of s.sections){id(b.key,"section key");checkBlock(b);must(!keys.has(b.key),"Repeated section key: "+b.key);keys.add(b.key);} }
  function validate(w) {
    must(w && w.format===FORMAT,"Not a Gatherleaf v1 workspace.");label(w.title,180,"workspace title");
    must(Array.isArray(w.sources)&&w.sources.length<=limits.sourceCount && Array.isArray(w.outline)&&w.outline.length<=limits.blocks,"Invalid workspace size.");
    must(JSON.stringify(w).length<=limits.bytes,"Workspace exceeds the 12M-character limit.");
    const sources=new Set(), used=new Set(); for(const s of w.sources){sourceShape(s);must(!sources.has(s.id),"Repeated source: "+s.id);sources.add(s.id);}
    for(const r of w.outline){id(r.key,"section key"); must(sources.has(r.source),"Outline refers to unknown source.");must(!used.has(ref(r)),"Repeated outline section."); used.add(ref(r));
      checkBlock(r.accepted);must(typeof r.frozen==="boolean","Invalid snapshot state.");must(Array.isArray(r.notes)&&r.notes.length<=limits.notes,"Invalid review notes.");
      for(const n of r.notes){text(n.text,2000,"note");must(typeof n.done==="boolean","Invalid note state.");}
    }return w;
  }
  const normalize = s => s.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
  function fenceStart(line){const m=line.match(/^ {0,3}(\x60{3,}|~{3,})(.*)$/);return m && !(m[1][0]==="\x60" && m[2].includes("\x60"))?{ch:m[1][0],len:m[1].length}:null;}
  const fenceEnd=(line, f)=>new RegExp("^ {0,3}"+f.ch+"{"+f.len+",}\\s*$").test(line);
  const trimBlank=s=>s.replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g,"");
  function parseSource(name, raw, level=2) {
    label(name,255,"source name"); must(typeof raw==="string" && raw.length<=limits.chars && !raw.includes("\u0000"),"Use a UTF-8 text source under 1M characters.");
    must([0,1,2,3].includes(level),"Choose whole file, H1, H2 or H3.");
    const input=normalize(raw);must(input.trim(),"The source is empty.");
    const fallback=name.replace(/\.(md|markdown|txt)$/i,"") || "Untitled";
    if (!level) return [{key:"document",title:fallback,body:trimBlank(input)}];
    const sections=[], keys=new Set();let active=null, lines=[],fence=null;
    function emit(){const body=trimBlank(lines.join("\n"));if(active || body){let b=active||{key:"preamble",title:fallback};id(b.key,"section key");label(b.title,300,"section title"); must(!keys.has(b.key),"Repeated heading key '"+b.key+"'. Add unique {#keys} to the headings.");keys.add(b.key);sections.push({...b,body});}lines=[];}
    const pattern=new RegExp("^ {0,3}#{"+level+"}[ \\t]+(.+?)\\s*$");
    for(const line of input.split("\n")){
      if(fence){lines.push(line);if(fenceEnd(line,fence))fence=null;continue;}
      if((fence=fenceStart(line))){lines.push(line);continue;}
      const mat=line.match(pattern); if(!mat){lines.push(line);continue;}
      emit();const h=mat[1].replace(/\s+#+\s*$/,"").trim();const ex=h.match(/^(.*?)\s+\{#([^}]+)\}\s*$/);const t=ex?ex[1].trim():h;const k=ex?ex[2]:slug(t);
      if(!k)fail("Heading needs an explicit {#key}: "+t); active={key:k,title:t};
    }emit();must(sections.length<=limits.blocks,"Too many sections.");return sections;
  }
  function current(w,r){return w.sources.find(s=>s.id===r.source)?.sections.find(b=>b.key===r.key);}
  function state(w,r){if(r.frozen)return "pinned";const c=current(w,r);return !c?"missing":eq(r.accepted,c)?"current":"changed";}
  function row(w,target){return w.outline.find(r=>ref(r)===target)||fail("Section is not in the outline: "+target);}
  function src(w,sid){return w.sources.find(s=>s.id===sid)||fail("Unknown source: "+sid);}
  function apply(w, command) {
    const o=validate(JSON.parse(JSON.stringify(w)));const a=command;
    switch(a.type){
      case "title":label(a.value,180,"workspace title");o.title=a.value.trim();break;
      case "import":{id(a.id,"source key");must(!o.sources.some(s=>s.id===a.id),"Source key already exists. Use refresh instead.");
        o.sources.push({id:a.id,name:a.name,level:a.level,sections:parseSource(a.name,a.raw,a.level)});break;}
      case "refresh":{const s=src(o,a.id);s.sections=parseSource(s.name,a.raw,s.level);break;}
      case "add":{const s=src(o,a.id);const keys=a.keys;must(Array.isArray(keys)&&keys.length,"Select one or more source sections.");
        for(const key of keys){const b=s.sections.find(v=>v.key===key)||fail("Unknown source section: "+key);must(!o.outline.some(r=>r.source===a.id && r.key===key),"Section already in outline: "+key); o.outline.push({source:s.id,key,accepted:{title:b.title,body:b.body},frozen:false,notes:[]});}break;}
      case "accept":{const r=row(o,a.ref),b=current(o,r)||fail("Section no longer exists in the source.");r.accepted={title:b.title,body:b.body};r.frozen=false;break;}
      case "pin":row(o,a.ref).frozen=true;break;
      case "unpin":row(o,a.ref).frozen=false;break;
      case "remove":{const r=row(o,a.ref);o.outline.splice(o.outline.indexOf(r),1);break;}
      case "move":{const r=row(o,a.ref);must(Number.isInteger(a.to)&&a.to>=0&&a.to<o.outline.length,"Destination outside outline.");o.outline.splice(o.outline.indexOf(r),1);o.outline.splice(a.to,0,r);break;}
      case "note":text(a.text,2000,"note");row(o,a.ref).notes.push({text:a.text.trim(),done:false});break;
      case "toggle":{const r=row(o,a.ref);must(Number.isInteger(a.index)&&r.notes[a.index],"Unknown note.");r.notes[a.index].done=!r.notes[a.index].done;break;}
      default:fail("Unknown operation.");
    }return validate(o);
  }
  const token=/\[\[([a-z0-9][a-z0-9-]{0,63}\/[a-z0-9][a-z0-9-]{0,63})\]\]/g;
  function segments(line,plain,code){return line.split(/(\x60[^\x60]*\x60)/g).map((part,i)=>i%2?code(part.slice(1,-1)):plain(part)).join("");}
  function refs(body){const out=[];let fence=null;for(const line of body.split("\n")){if(fence){if(fenceEnd(line,fence))fence=null;continue;}if((fence=fenceStart(line)))continue;
    segments(line,p=>{for(const m of p.matchAll(token))out.push(m[1]);return "";},()=>"");}return out;}
  function assess(w){
    const known=new Set(w.outline.map(ref)), issues=[];if(!w.outline.length)issues.push({type:"empty",ref:null,message:"Add a source section to the outline."});
    w.outline.forEach((r,i)=>{const s=state(w,r);if(s==="changed"||s==="missing")issues.push({ref:ref(r),type:s,message:s==="changed"?"Review the new source text.":"Source section missing: pin its accepted text or remove it."});
      for(const k of new Set(refs(r.accepted.body)))if(!known.has(k))issues.push({ref:ref(r),type:"link",message:"Target not in outline: "+k});
      r.notes.forEach(n=>{if(!n.done)issues.push({ref:ref(r),type:"note",message:n.text});});});return issues;
  }
  function diff(a,b){
    if(a===b)return [];const x=a.split("\n"),y=b.split("\n");let start=0,end=0;
    while(start<x.length&&start<y.length&&x[start]===y[start])start++;
    while(end<x.length-start&&end<y.length-start&&x[x.length-1-end]===y[y.length-1-end])end++;
    const A=x.slice(start,x.length-end),B=y.slice(start,y.length-end),out=[];const push=(op,line)=>out.push({op,line});
    x.slice(0,start).forEach(l=>push("same",l));
    if(A.length*B.length>300000){A.forEach(l=>push("remove",l));B.forEach(l=>push("add",l));}
    else{const rows=Array.from({length:A.length+1},()=>new Uint32Array(B.length+1));for(let i=A.length-1;i>=0;i--)for(let j=B.length-1;j>=0;j--)rows[i][j]=A[i]===B[j]?1+rows[i+1][j+1]:Math.max(rows[i+1][j],rows[i][j+1]);
      let i=0,j=0;while(i<A.length||j<B.length){if(i<A.length&&j<B.length&&A[i]===B[j]){push("same",A[i++]);j++;}else if(j===B.length||(i<A.length&&rows[i+1][j]>=rows[i][j+1]))push("remove",A[i++]);else push("add",B[j++]);}}
    if(end)x.slice(-end).forEach(l=>push("same",l));return out;
  }
  const esc=s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  const anchor=k=>"gl-"+k.replace("/","_");
  function formatBody(body,index,mode){
    const out=[];let fence=null,paragraph=[],list=false;
    function inline(s){return segments(s,p=>(mode==="html"?esc(p):p).replace(token,(full,k)=>{const t=index.get(k);if(!t)return mode==="html"?'<span class="unresolved">'+esc(full)+'</span>':full;return mode==="html"?'<a href="#'+anchor(k)+'">§ '+t.n+' · '+esc(t.title)+'</a>':'[§ '+t.n+'](#'+anchor(k)+')';}),c=>mode==="html"?"<code>"+esc(c)+"</code>":"\x60"+c+"\x60");}
    function flush(){if(paragraph.length){out.push("<p>"+paragraph.map(inline).join("<br>")+"</p>");paragraph=[];}if(list){out.push("</ul>");list=false;}}
    for(const l of body.split("\n")){
      if(fence){if(fenceEnd(l,fence)){fence=null;out.push(mode==="html"?"</code></pre>":l);}else out.push(mode==="html"?esc(l)+"\n":l);continue;}
      if((fence=fenceStart(l))){if(mode==="html"){flush();out.push("<pre><code>");}else out.push(l);continue;}
      if(mode==="md"){out.push(inline(l.replace(/^( {0,3})(#{1,6})([ \t]+)/,(_,sp,h,ws)=>sp+"#".repeat(Math.max(3,h.length))+ws)));continue;}
      const hd=l.match(/^ {0,3}#{1,6}[ \t]+(.+)$/),li=l.match(/^[-*] (.+)$/);
      if(!l.trim())flush();else if(hd){flush();out.push("<h3>"+inline(hd[1])+"</h3>");}
      else if(li){if(!list){flush();out.push("<ul>");list=true;}out.push("<li>"+inline(li[1])+"</li>");}
      else{if(list)flush();paragraph.push(l);}
    }if(mode==="html"){if(fence)out.push("</code></pre>");flush();}else if(fence){out.push(fence.ch.repeat(fence.len));}return out.join(mode==="html"?"":"\n");
  }
  function sectionHTML(w,r){const idx=new Map(w.outline.map((v,i)=>[ref(v),{n:i+1,title:v.accepted.title}]));return formatBody(r.accepted.body,idx,"html");}
  const printCSS=':root{color:#172923;background:#fff;font:17px/1.63 Georgia,serif}body{margin:4rem auto;max-width:50rem;padding:0 clamp(1rem,5vw,4rem);overflow-wrap:anywhere}header{border-bottom:3px double #43584b}h1,h2,h3{line-height:1.22}h1{font-size:2.5rem}h2{margin:2.6rem 0 .5rem}nav,small{font:14px/1.65 system-ui,sans-serif}a{color:#19583c}pre{white-space:pre-wrap;background:#f1f3ef;padding:1rem}code{font-size:.9em}.unresolved{color:#9b3428}@media print{@page{margin:20mm}body{max-width:none;margin:0;padding:0}h2,h3{break-after:avoid}pre{white-space:pre-wrap}a{color:inherit}}';
  function render(w,mode="html",draft=false){
    validate(w);must(["html","md"].includes(mode),"Unknown output format.");const problems=assess(w);if(!draft&&problems.length)fail("Export blocked: "+problems.length+" review item(s). "+problems[0].message);
    const idx=new Map(w.outline.map((r,i)=>[ref(r),{n:i+1,title:r.accepted.title}]));
    if(mode==="md")return "# "+w.title+"\n\n"+w.outline.map((r,i)=>'<a id="'+anchor(ref(r))+'"></a>\n\n## '+(i+1)+". "+r.accepted.title+"\n\n"+formatBody(r.accepted.body,idx,"md")).join("\n\n")+"\n";
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; style-src &#39;unsafe-inline&#39;"><title>'+esc(w.title)+'</title><style>'+printCSS+'</style><body><header><small>'+(draft?'REVIEW PROOF · NOT A FINAL EDITION':'COMPILED EDITION')+'</small><h1>'+esc(w.title)+'</h1></header><nav aria-label="Contents"><ol>'+w.outline.map(r=>'<li><a href="#'+anchor(ref(r))+'">'+esc(r.accepted.title)+'</a></li>').join("")+'</ol></nav><main>'+w.outline.map((r,i)=>'<section id="'+anchor(ref(r))+'"><h2>'+(i+1)+'. '+esc(r.accepted.title)+'</h2>'+formatBody(r.accepted.body,idx,"html")+'</section>').join("")+'</main></body></html>';
  }
  return {FORMAT,limits,workspace,validate,parseSource,apply,assess,diff,render,ref,src,row,current,state,slug,esc,anchor,sectionHTML};
});
