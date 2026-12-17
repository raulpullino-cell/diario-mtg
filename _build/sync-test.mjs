globalThis.localStorage={getItem(){return null},setItem(){}};
const {plan}=await import("./t.mjs");
const L=(o)=>new Map(Object.entries(o)), R=(o)=>new Map(Object.entries(o));
const st=(x={})=>({uid:"u",meta:{},tomb:{},lastPull:0,pushed:0,...x});
let p;
// primeiro login: local sem selo, remoto vazio -> envia
p=plan(L({"matches|a":{id:"a"}}),st(),R({}),true); console.assert(p.push.length==1&&!p.apply.length,"1");
// primeiro login: remoto tem outro -> baixa, e envia o local
p=plan(L({"matches|a":{id:"a"}}),st(),R({"matches|b":{u:5,data:{id:"b"}}}),true); console.assert(p.push.length==1&&p.apply.length==1,"2");
// remoto mais novo vence, conflito se local editado depois do último envio
p=plan(L({"matches|a":{id:"a"}}),st({meta:{"matches|a":100},pushed:50,lastPull:50}),R({"matches|a":{u:200,data:{id:"a",x:1}}}),false); console.assert(p.apply.length==1&&p.conflicts.length==1,"3");
// local mais novo envia
p=plan(L({"matches|a":{id:"a"}}),st({meta:{"matches|a":300},pushed:50,lastPull:50}),R({"matches|a":{u:200,data:{}}}),false); console.assert(p.push.length==1&&!p.apply.length,"4");
// exclusão local envia tombstone; exclusão remota apaga local
p=plan(L({}),st({tomb:{"matches|a":300},pushed:50,lastPull:50}),R({}),false); console.assert(p.push[0].del,"5");
p=plan(L({"matches|a":{id:"a"}}),st({meta:{"matches|a":100},pushed:150,lastPull:150}),R({"matches|a":{u:200,del:true}}),false); console.assert(p.apply[0].del&&!p.conflicts.length,"6");
// remoto novo sem local
p=plan(L({}),st({pushed:50,lastPull:50}),R({"matches|z":{u:200,data:{id:"z"}}}),false); console.assert(p.apply.length==1,"7");
// nada mudou
p=plan(L({"matches|a":{id:"a"}}),st({meta:{"matches|a":100},pushed:150,lastPull:150}),R({}),false); console.assert(!p.push.length&&!p.apply.length,"8");
console.log("ok");
