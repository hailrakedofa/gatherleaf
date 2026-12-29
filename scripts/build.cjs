"use strict";
const fs=require("node:fs"),path=require("node:path");const root=path.join(__dirname,"..");const read=f=>fs.readFileSync(path.join(root,"src",f),"utf8");
let out=read("index.html");for(const [mark,f] of Object.entries({CSS:"style.css",CORE:"core.js",DEMO:"demo.js",UI:"ui.js"})){const v=read(f);if(mark!=="CSS"&&/<\/script/i.test(v))throw Error("Unexpected script sentinel in "+f);out=out.replace("/*__"+mark+"__*/",()=>v);}
fs.writeFileSync(path.join(root,"Gatherleaf.html"),out);
