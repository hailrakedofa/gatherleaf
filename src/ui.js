(function(){
"use strict";
const G=Gatherleaf,e=G.esc, $=id=>document.getElementById(id), desk=$("workspace");
let book,view="outline",section="",source="",db=null,rev=0,busy=false,conflict=false,volatile=false,filter="",example=false;
const btn=(label,action,key="",klass="",disabled=false)=>'<button type="button" data-do="'+action+'" data-key="'+e(key)+'" class="'+klass+'" '+(disabled?"disabled":"")+'>'+e(label)+'</button>';
const status=(s,err=false)=>{$("notice").textContent=s;$("notice").className=err?"error":"";};
const tag=(s)=>'<span class="state '+e(s)+'">'+e(s)+'</span>';
function newdb(){return new Promise((resolve,reject)=>{const r=indexedDB.open("gatherleaf-editions-v1",1);r.onupgradeneeded=()=>r.result.createObjectStore("desk");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error("Local store blocked."));});}
function get(db){return new Promise((resolve,reject)=>{const r=db.transaction("desk").objectStore("desk").get("active");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
function persist(next,sample){if(!db)return Promise.resolve();return new Promise((resolve,reject)=>{
  const t=db.transaction("desk","readwrite"),store=t.objectStore("desk"),r=store.get("active");let clash=false;
  r.onsuccess=()=>{if((r.result?.revision||0)!==rev){clash=true;t.abort();}else store.put({revision:rev+1,book:next,example:sample},"active");};
  t.oncomplete=()=>{rev++;resolve();};t.onabort=()=>{if(clash)conflict=true;reject(Error(clash?"Another tab saved a newer edition. Download this copy, then reload.":"Local save failed. Download the file before closing."));};
});}
async function replace(next,sample=false){if(busy)throw Error("A save is in progress.");if(conflict)throw Error("Download your copy and reload to avoid overwriting newer changes.");busy=true;try{G.validate(next);await persist(next,sample);book=next;example=sample;}finally{busy=false;}}
async function change(a){await replace(G.apply(book,a),example);}
function savefile(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function fileText(file,max){if(!file)throw Error("Choose a file first.");if(file.size>max)throw Error("File is too large.");try{return new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer());}catch{throw Error("Save this file as UTF-8 text first.");}}
function openModal(title,html){$("dialogTitle").textContent=title;$("dialogBody").innerHTML=html;if(!$("dialog").open)$("dialog").showModal();}
function close(){if($("dialog").open)$("dialog").close();}
function choices(){if(!book.outline.some(r=>G.ref(r)===section))section=book.outline[0]?G.ref(book.outline[0]):"";if(!book.sources.some(s=>s.id===source))source=book.sources[0]?.id||"";}
function layout(rail,page){return '<div class="spread"><aside class="rail">'+rail+'</aside><article class="paper">'+page+'</article></div>';}
function render(){
  choices();$("title").textContent=book.title;$("eyebrow").textContent=example?"EXAMPLE / WORKING EDITION":"WORKING EDITION";
  $("summary").textContent=book.outline.length+" sections · "+book.sources.length+" sources";
  $("saveState").textContent=conflict?"Another tab has newer edits":volatile?"Memory only · save a file":rev?"Saved on this device":"Built-in example · not yet saved";
  ["outline","sources","review","export"].forEach(v=>{const b=$(v+"Tab");if(v===view)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});
  const issues=G.assess(book);let html="";
  if(view==="outline"){
    const rail='<div class="railhead"><h3>Document order</h3>'+btn("Add sections","sources")+'</div><ol>'+book.outline.map((r,i)=>'<li><button class="pick" data-do="pick" data-key="'+e(G.ref(r))+'" aria-current="'+(section===G.ref(r))+'"><span class="num">'+String(i+1).padStart(2,"0")+'</span><span>'+e(r.accepted.title)+'<small>'+e(r.source)+' / '+tag(G.state(book,r))+'</small></span></button></li>').join("")+'</ol>';
    if(!section)html=layout(rail,'<span class="folio">EMPTY OUTLINE</span><h2>Start with a source</h2><p class="hint">Import a Markdown or plain-text file, then choose the sections this edition needs.</p>'+btn("Open sources","sources","","primary"));
    else{const r=G.row(book,section),i=book.outline.indexOf(r),s=G.state(book,r);
      html=layout(rail,'<span class="folio">SECTION '+String(i+1).padStart(2,"0")+' / ACCEPTED TEXT</span><h2>'+e(r.accepted.title)+'</h2><div class="refline">'+e(G.src(book,r.source).name)+' · '+e("[["+section+"]]")+'</div><hr><div class="reading">'+(r.accepted.body?G.sectionHTML(book,r):"<em>No body text.</em>")+'</div><div class="rowtools">'+btn("Move up","up","","",i===0)+btn("Move down","down","","",i===book.outline.length-1)+btn("Review section","detail")+btn("Remove from outline","remove","","link")+'</div>');}}
  if(view==="sources"){
    const list=book.sources.map(s=>'<li><button class="pick" data-do="src" data-key="'+e(s.id)+'" aria-current="'+(source===s.id)+'"><span>'+e(s.name)+'<small>'+e(s.id)+' · '+s.sections.length+' sections</small></span></button></li>').join("");
    const rail='<div class="railhead"><h3>Source library</h3>'+btn("Import file","import")+'</div><ol>'+list+'</ol>';
    if(!source)html=layout(rail,'<span class="folio">SOURCE LIBRARY</span><h2>No source files yet</h2><p class="hint">Import a local file to inspect its sections. Nothing is uploaded.</p>'+btn("Import first source","import","","primary"));
    else{const s=G.src(book,source);html=layout(rail,'<span class="folio">SOURCE / '+e(s.id)+'</span><div class="sectionhead"><h2>'+e(s.name)+'</h2>'+btn("Refresh from file","refresh")+'</div><p class="hint">'+(s.level?"Split at H"+s.level+" headings.":"Stored as one section.")+' Refreshing never silently replaces the accepted edition.</p><label for="filter">Find a section</label><input type="text" id="filter" value="'+e(filter)+'"><div id="sourceRows"></div>');}}
  if(view==="review"){const rail='<div class="railhead"><h3>Review queue</h3><span>'+issues.length+' open</span></div><ol>'+issues.map((x,i)=>'<li>'+btn((i+1)+'. '+(x.ref||"Edition")+" · "+x.type,x.ref?"detail":"sources",x.ref||"","pick")+'</li>').join("")+'</ol>';
    const r=book.outline.find(x=>G.ref(x)===section);
    let pg='<span class="folio">REVIEW DESK</span><h2>'+(!r?"No sections to review":e(r.accepted.title))+'</h2>';
    if(r){const s=G.state(book,r),c=G.current(book,r);pg+='<p class="refline">'+e(section)+' · '+tag(s)+'</p>';
      if(s==="changed"){pg+='<h3 class="reviewtitle">Accepted vs. current source</h3><div class="diff">'+G.diff(r.accepted.title+"\n"+r.accepted.body,c.title+"\n"+c.body).map(x=>'<div class="'+x.op+'">'+e(({add:"+ ",remove:"− ",same:"  "})[x.op]+x.line)+'</div>').join("")+'</div>'+btn("Accept source revision","accept","","primary")+' '+btn("Keep pinned copy","pin");}
      else if(s==="missing")pg+='<p class="hint alert">This section is absent from the latest source. Its accepted text has been retained. Pin it deliberately or remove it.</p>'+btn("Pin accepted copy","pin")+" "+btn("Remove from outline","remove");
      else if(s==="pinned")pg+='<p class="hint">This edition deliberately uses a frozen snapshot.</p>'+btn("Resume tracking source","unpin");
      else pg+='<p class="hint">The accepted text matches the current source.</p>';
      const links=issues.filter(x=>x.ref===section&&x.type==="link");if(links.length)pg+='<hr><h3>Unresolved references</h3>'+links.map(x=>'<p class="alert">'+e(x.message)+'</p>').join("")+btn("Find target in sources","sources");
      pg+='<hr><h3>Review checklist</h3>'+r.notes.map((n,i)=>'<div class="note"><input id="note-'+i+'" type="checkbox" data-do="toggle" data-key="'+i+'" '+(n.done?"checked":"")+'><label for="note-'+i+'" class="'+(n.done?"done":"")+'">'+e(n.text)+'</label></div>').join("")+'<form id="noteForm"><label for="noteText">New review item</label><textarea id="noteText" rows="2" maxlength="2000" required></textarea><div>'+btn("Add review item","note")+'</div></form>';
    }html=layout(rail,pg);}
  if(view==="export"){
    const rail='<div class="railhead"><h3>Edition checks</h3></div>'+(issues.length?issues.map(x=>'<div class="indexline">'+btn(x.ref||"Edition",x.ref?"detail":"sources",x.ref||"","link")+'<small class="muted">'+e(x.message)+'</small></div>').join(""):'<p class="hint">All sections are current or explicitly pinned. No open notes or broken internal references.</p>');
    html=layout(rail,'<span class="folio">OUTPUT / READER PROOF</span><h2>'+e(book.title)+'</h2><p class="hint">'+(issues.length?'Draft only: resolve '+issues.length+' review item(s) to release a final document.':'Ready to export. Open the HTML file in a browser to print or save as PDF.')+'</p><div class="controls">'+btn("Download print HTML","html","","primary",issues.length>0)+btn("Download Markdown","md","","",issues.length>0)+btn("Save workspace","backup")+'</div><iframe title="Draft document proof" sandbox class="proof" id="proof"></iframe>');}
  desk.innerHTML=html;if(view==="sources"&&source)sourceRows();if(view==="export")$("proof").srcdoc=G.render(book,"html",true);
}
function sourceRows(){const s=G.src(book,source),inOutline=new Set(book.outline.map(G.ref));const rows=s.sections.filter(b=>(b.title+" "+b.key).toLowerCase().includes(filter.toLowerCase()));
  $("sourceRows").innerHTML=rows.length?rows.map(b=>{const inc=inOutline.has(s.id+"/"+b.key);return '<div class="itemline"><div class="text"><b>'+e(b.title)+'</b><small class="muted">'+e(b.key)+'</small></div>'+btn(inc?"In outline":"Add to outline","add",b.key,"",inc)+'</div>';}).join(""):"<p class='empty'>No matching sections. Clear the search to see all.</p>";}
function fileDialog(){openModal("Workspace files",'<p class="hint">Your sources, accepted snapshots, outline and notes travel together in one file. Save a copy before switching editions.</p><div class="controls">'+btn("Download workspace","backup","","primary")+btn("Rename edition","rename")+btn("New edition","new")+'</div><hr><label for="workspaceFile">Open workspace from disk</label><input type="file" id="workspaceFile" accept=".json,.gatherleaf"><p class="filehelp">Opening a file replaces the active local edition.</p>'+btn("Replace with selected file","restore")+'<hr>'+btn("Load working example","example"));}
function sourceDialog(refresh){const s=refresh?G.src(book,source):null;openModal(refresh?"Refresh "+s.name:"Import a source",'<p class="hint">'+(s?"Use a revised copy of the same source. Stable heading keys keep approved text tied to the right section.":"Choose a UTF-8 Markdown or text file. Add {#stable-key} to headings that may be renamed.")+'</p><label for="sourceFile">Source file</label><input id="sourceFile" type="file" accept=".md,.markdown,.txt,text/plain">'+(s?"":'<label for="sourceID">Stable source key</label><input type="text" id="sourceID" placeholder="e.g. team-guide" maxlength="64"><label for="level">Section boundaries</label><select id="level"><option value="2">H2 / ## Section</option><option value="1">H1 / # Section</option><option value="3">H3 / ### Section</option><option value="0">Whole file</option></select>')+'<div class="rowtools">'+btn(s?"Review refreshed source":"Import source",s?"commitRefresh":"commitImport","","primary")+'</div>');}
function matchingButtons(el){
  return [...desk.querySelectorAll("button[data-do]")].filter(b=>b.dataset.do===el.dataset.do&&b.dataset.key===el.dataset.key);
}
function go(v,el){
  const active=el&&desk.contains(el)&&document.activeElement===el;
  const changed=v!==view;
  const keyboard=active&&el.matches(":focus-visible");
  // Duplicate review items can point to the same section. Preserve the
  // exact occurrence, not just its reference, when rebuilding the queue.
  const occurrence=active&&!changed?matchingButtons(el).indexOf(el):-1;
  const railScroll=occurrence>=0?el.closest(".rail ol")?.scrollTop:null;
  view=v;render();
  if(!active)return;
  if(!changed&&occurrence>=0){
    const replacement=matchingButtons(el)[occurrence];
    if(replacement&&!replacement.disabled){
      const rail=replacement.closest(".rail ol");
      if(rail&&railScroll!=null)rail.scrollTop=railScroll;
      replacement.focus({preventScroll:!keyboard});return;
    }
  }
  // Only keyboard-driven navigation to a different view needs to land at
  // the new content. Pointer navigation should not jump or scroll the page.
  if(changed&&keyboard){
    const heading=desk.querySelector(".paper h2");
    if(heading){heading.tabIndex=-1;heading.focus();return;}
  }
  if(!changed&&keyboard)desk.focus({preventScroll:true});
}
function confirmDialog(title,text,action){openModal(title,'<p class="hint">'+e(text)+'</p><div class="rowtools">'+btn("Cancel","close")+btn(title,action,"","primary")+'</div>');}
async function act(action,k,el){status("");let msg="",focusAfter="";
  if(action==="files")return fileDialog();if(action==="close")return close();if(action==="import"||action==="refresh")return sourceDialog(action==="refresh");
  if(action==="backup"){savefile((G.slug(book.title)||"edition")+".gatherleaf.json",JSON.stringify(book,null,2)+"\n","application/json");status("Workspace download prepared.");return;}
  if(action==="restore"){const next=G.validate(JSON.parse(await fileText($("workspaceFile").files[0],G.limits.bytes*4)));await replace(next);section="";source="";filter="";close();go("outline");status("Workspace opened.");return;}
  if(action==="example")return confirmDialog("Load example","Replace the active local edition with the example? Download a workspace copy first if needed.","doExample");
  if(action==="doExample"){await replace(gatherleafDemo(G),true);section="";source="";filter="";close();go("outline");return;}
  if(action==="new"||action==="rename")return openModal(action==="new"?"Create an edition":"Rename edition",'<label for="newTitle">Edition title</label><input type="text" id="newTitle" maxlength="180" value="'+e(action==="new"?"":book.title)+'">'+(action==="new"?'<p class="hint">Creating a new edition replaces the active workspace. Download the current file first to keep it.</p>':'')+'<div class="rowtools">'+btn(action==="new"?"Create new edition":"Save title",action==="new"?"doNew":"doRename","","primary")+'</div>');
  if(action==="doNew"||action==="doRename"){const value=$("newTitle").value;if(action==="doNew"){await replace(G.workspace(value));source="";section="";filter="";}else await change({type:"title",value});close();go("outline");return;}
  if(action==="commitImport"||action==="commitRefresh"){const f=$("sourceFile").files[0],raw=await fileText(f,4*G.limits.chars);const add=action==="commitImport";const id=add?$("sourceID").value.trim():source;await change(add?{type:"import",id,name:f.name,level:+$("level").value,raw}:{type:"refresh",id,raw});source=id;filter="";close();go("sources");status(add?"Source imported. Choose sections to include.":"Source refreshed. Accepted text is unchanged until reviewed.");return;}
  if(["sources","outline","review","export"].includes(action)){if(action==="review")section=G.assess(book).find(x=>x.ref)?.ref||section;return go(action,el);}
  if(action==="pick"){section=k;return go("outline",el);}
  if(action==="detail"){section=k||section;return go("review",el);}
  if(action==="src"){source=k;filter="";return go("sources",el);}
  if(action==="remove")return confirmDialog("Remove section","Remove this section and its review notes from the edition? The source library remains unchanged.","confirmRemove");
  if(action==="confirmRemove"){await change({type:"remove",ref:section});close();msg="Section removed from outline.";}
  if(action==="up"||action==="down"){await change({type:"move",ref:section,to:book.outline.indexOf(G.row(book,section))+(action==="up"?-1:1)});msg="Section order saved.";}
  if(action==="add"){await change({type:"add",id:source,keys:[k]});msg="Added to document order.";}
  if(["accept","pin","unpin"].includes(action)){await change({type:action,ref:section});msg="Review decision saved.";}
  if(action==="note"){await change({type:"note",ref:section,text:$("noteText").value});msg="Review item added.";focusAfter="noteText";}
  if(action==="toggle"){await change({type:"toggle",ref:section,index:+k});msg="Review item updated.";focusAfter="note-"+k;}
  if(action==="html"||action==="md"){savefile((G.slug(book.title)||"edition")+"."+action,G.render(book,action),action==="html"?"text/html":"text/markdown");status("Final edition download prepared.");return;}
  render();if(focusAfter)$(focusAfter)?.focus();else if(el?.dataset.do){const found=[...desk.querySelectorAll("[data-do]")].find(b=>b.dataset.do===el.dataset.do&&b.dataset.key===k&&!b.disabled);(found||desk).focus();}if(msg)status(msg);
}
function run(a,k,el){act(a,k,el).catch(err=>{const m=err?.message||"Operation failed.";status(m,true);if($("dialog").open){let p=$("dialogError");if(!p){p=document.createElement("p");p.id="dialogError";p.className="alert";p.setAttribute("role","alert");$("dialogBody").append(p);}p.textContent=m;}if(conflict)$("saveState").textContent="Conflict: download this copy, then reload.";});}
document.addEventListener("click",ev=>{const link=ev.target.closest(".reading a[href]");if(link){const row=book.outline.find(r=>"#"+G.anchor(G.ref(r))===link.getAttribute("href"));if(row){ev.preventDefault();section=G.ref(row);go("outline");desk.focus();return;}}const b=ev.target.closest("[data-do]");if(b)run(b.dataset.do,b.dataset.key||"",b);});
document.addEventListener("submit",ev=>{if(ev.target.id==="noteForm"){ev.preventDefault();run("note","",ev.target);}});
document.addEventListener("input",ev=>{if(ev.target.id==="filter"){filter=ev.target.value;sourceRows();}});
document.addEventListener("change",ev=>{if(ev.target.id==="sourceFile"&&$("sourceID")&&!$("sourceID").value)$("sourceID").value=G.slug(ev.target.files[0]?.name?.replace(/\.[^.]+$/,"")||"");});
$("files").onclick=()=>run("files","");["outline","sources","review","export"].forEach(v=>$(v+"Tab").onclick=()=>run(v,""));
(async()=>{let found;try{db=await newdb();found=await get(db);}catch{volatile=true;db=null;}if(found){try{book=G.validate(found.book);rev=found.revision;example=found.example===true;}catch{conflict=true;status("Local edition could not be decoded; it was not overwritten. Open a saved workspace in a fresh browser profile.",true);}}
  if(!book){book=gatherleafDemo(G);example=true;}render();if(volatile)status("Browser storage is unavailable. Download a workspace file before you close this tab.");})().catch(err=>status(err.message,true));
})();
