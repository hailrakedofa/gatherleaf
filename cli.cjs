#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),{TextDecoder}=require("node:util"),path=require("node:path"),G=require("./src/core.js");
const help="Gatherleaf 1.0 | offline edition compiler\n\n"+
"  new TITLE                                  → workspace JSON\n  example                                    → populated workspace JSON\n  import BOOK SOURCE_KEY LEVEL FILE          → new workspace JSON\n  refresh BOOK SOURCE_KEY FILE               → new workspace JSON\n  add BOOK SOURCE_KEY SECTION_KEY [...]      → new workspace JSON\n  accept|pin|unpin|remove BOOK SOURCE/KEY    → new workspace JSON\n  move BOOK SOURCE/KEY POSITION              → new workspace JSON (1-based)\n  note BOOK SOURCE/KEY TEXT                  → new workspace JSON\n  toggle BOOK SOURCE/KEY NUMBER              → new workspace JSON (1-based)\n  status BOOK                                → review issues JSON; 3 if blocked\n  catalog BOOK                               → source keys + available headings\n  diff BOOK SOURCE/KEY                       → signed accepted/current lines\n  build BOOK html|md                         → final output; 3 if blocked\n  proof BOOK                                 → draft HTML, labeled review proof\n\nBOOK may be - for stdin. LEVEL: 0 whole file, 1–3 heading depth.\nRedirect results into a NEW file; never redirect into the input path.\nNo command edits the source files or input workspace.";
function read(p,limit){if(p!=="-"&&fs.statSync(p).size>limit)throw Error("Input too large.");const buf=fs.readFileSync(p==="-"?0:p);if(buf.length>limit)throw Error("Input too large.");return new TextDecoder("utf-8",{fatal:true}).decode(buf);}
function run(argv){const [cmd,...a]=argv;const exact=n=>{if(a.length!==n)throw Error("Wrong number of arguments. Run --help.");};
  const json=v=>JSON.stringify(v,null,2)+"\n";if(!cmd||cmd==="--help"||cmd==="-h")return [0,help+"\n"];
  if(cmd==="new"){exact(1);return [0,json(G.workspace(a[0]))];}if(cmd==="example"){exact(0);return [0,json(require("./src/demo.js")(G))];}
  if(!a.length)throw Error("Missing workspace file.");const w=G.validate(JSON.parse(read(a[0],G.limits.bytes*4)));
  if(cmd==="catalog"){exact(1);return [0,json(w.sources.map(s=>({id:s.id,name:s.name,level:s.level,sections:s.sections.map(({key,title})=>({key,title}))})))];}
  if(cmd==="status"){exact(1);const issues=G.assess(w);return [issues.length?3:0,json({title:w.title,sections:w.outline.length,issues})];}
  if(cmd==="diff"){exact(2);const r=G.row(w,a[1]),cur=G.current(w,r);return [0,cur?G.diff(r.accepted.title+"\n"+r.accepted.body,cur.title+"\n"+cur.body).map(l=>({same:"  ",add:"+ ",remove:"- "})[l.op]+l.line).join("\n")+"\n":"Source section missing. Accepted text retained.\n"];}
  if(cmd==="proof"){exact(1);return [0,G.render(w,"html",true)];}if(cmd==="build"){exact(2);if(!["html","md"].includes(a[1]))throw Error("Choose html or md.");if(G.assess(w).length)return [3,"","Final export blocked. Run status for the review queue.\n"];return [0,G.render(w,a[1])];}
  let op;switch(cmd){
  case "import":exact(4);op={type:cmd,id:a[1],level:Number(a[2]),name:path.basename(a[3]),raw:read(a[3],4*G.limits.chars)};break;
  case "refresh":exact(3);op={type:cmd,id:a[1],raw:read(a[2],4*G.limits.chars)};break;
  case "add":if(a.length<3)throw Error("Missing section key.");op={type:cmd,id:a[1],keys:a.slice(2)};break;
  case "accept":case "pin":case "unpin":case "remove":exact(2);op={type:cmd,ref:a[1]};break;
  case "move":exact(3);op={type:cmd,ref:a[1],to:Number(a[2])-1};break;
  case "toggle":exact(3);op={type:cmd,ref:a[1],index:Number(a[2])-1};break;
  case "note":exact(3);op={type:cmd,ref:a[1],text:a[2]};break;
  default:throw Error("Unknown command: "+cmd);}
  return [0,json(G.apply(w,op))];
}
if(require.main===module){try{const [code,out,err]=run(process.argv.slice(2));process.stdout.write(out);if(err)process.stderr.write(err);process.exitCode=code;}catch(e){process.stderr.write("Gatherleaf: "+e.message+"\n");process.exitCode=2;}}module.exports={run};
