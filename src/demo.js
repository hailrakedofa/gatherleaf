(function(root,fn){if(typeof module==="object" && module.exports)module.exports=fn;else root.gatherleafDemo=fn;})(globalThis,function(G){
  let w=G.workspace("First-week field guide");
  const set=a=>{w=G.apply(w,a);};
  set({type:"import",id:"team",name:"working-agreement.md",level:2,raw:"## Start here {#start}\nYour first week is for learning how the team works. Pick one small task, find a reviewer, and ship it together.\n\n- Pair with the person on support rotation.\n- Keep a short record of the decisions you make.\n- See [[release/checklist]] before handing work over.\n\n## Ask for a review {#review}\nSend a short summary and ask a reviewer to look at the complete change."});
  set({type:"import",id:"release",name:"release-practice.md",level:2,raw:"## Before handoff {#checklist}\nRun the checks from a clean checkout. Include the observed result and anything you could not verify.\n\n- Rebuild the sample.\n- Open it as a new user.\n- Hand the reviewer the exact artifact.\n\n## Backout {#backout}\nKeep the previous known-good package until the replacement passes a clean install."});
  set({type:"add",id:"team",keys:["start","review"]});set({type:"add",id:"release",keys:["checklist"]});
  set({type:"refresh",id:"team",raw:"## Start here {#start}\nYour first week is for learning how the team works. Pick one small task, find a reviewer, and ship it together.\n\n- Pair with the person on support rotation.\n- Keep a short record of the decisions you make.\n- See [[release/checklist]] before handing work over.\n\n## Ask for a review {#review}\nSend a short summary with the checks you ran. Ask the reviewer to try the same workflow from a clean checkout."});
  set({type:"note",ref:"team/review",text:"Confirm that the review instructions match the new handoff practice."});
  return w;
});
