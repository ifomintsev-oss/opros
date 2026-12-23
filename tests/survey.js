// Проверки опроса в настоящем браузере. Запуск: node tests/survey.js [путь к прежней версии index.html для сверки]
// Нужен Playwright с Chromium. Ответы никуда не отправляются.
const {chromium}=require("playwright"),path=require("path"),fs=require("fs"),assert=require("assert");
const url=f=>"file://"+path.resolve(f),NEW=url(path.join(__dirname,"..","index.html")),OLD=process.argv[2]&&url(process.argv[2]);
const norm=s=>s.replace(/[\u00a0\u202f\s]+/g," ").trim();
const PATHS={
 "live, 26 вопросов":{n:26,a:{f2:"f",f3:"45-59",a1:"live",a2:"all",a3:"me",b1:"3-6",b2:"no",b3:"yes",b4:"lt1",b5:"both",c1:4,c2:3,c3:"much",c4:["gp","life","dx","chronic","mind","senior"],c5:"Бассейн\n<b>&",vwB:[20000,40000,60000,90000],vwE:[50000,50000,150000,300000],d1:["Скорее да","Скорее нет"],d2:90000,d3:"year",d4:["spouse","kids18"],e1:["price","other"],e2:"Цена",f1:"yes",f4:["kids"],g1:["Анна"," +7 (701) 123-45-67"]}},
 "rent + never, 21 вопрос":{n:21,a:{f2:"m",f3:"75+",a1:"rent",a2:"lt3",a3:"both",b1:"dk",b2:"own",b3:"no",b4:"never",c1:1,c2:5,c3:"same",c4:["dx","life","chronic","mind","senior","gp"],c5:"",vwB:[5000,10000,15000,20000],vwE:[5000,10000,15000,20000],d1:["Точно да","Точно да"],d3:"any",e1:["away"],f1:"no",g1:["",""]}}};
let b,checks=0;const eq=(x,y,m)=>{checks++;assert.deepStrictEqual(x,y,m)};
async function open(u,data){const p=await b.newPage({viewport:{width:1280,height:900}});p.bad=[];
 p.on("pageerror",e=>p.bad.push(String(e)));
 await p.route(/^https?:/,r=>{p.bad.push(r.request().url());r.abort()});
 await p.addInitScript(d=>{window.claude={hot:{data:d,snapshot:f=>{window.S=f()}}}},data);
 await p.goto(u,{waitUntil:"load"});return p}
const st=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.S)));
const q=p=>p.locator("h2").textContent();
const step=(p,i)=>p.waitForFunction(i=>window.S.i===i,i);
const range=(p,k,v)=>p.locator(`#r_${k}`).evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event("input",{bubbles:true}))},v);
const click=(p,k,v)=>p.locator(`.opt[data-k="${k}"][data-v="${v}"]`).click();
async function answer(p,id,v){
 if(id==="d1"){await click(p,"d1b",v[0]);await click(p,"d1e",v[1]);return}
 if(id==="vwB"||id==="vwE"){for(let i=0;i<4;i++)await range(p,id+"vw"+(i+1),v[i])}
 else if(id==="d2")await range(p,"d2",v);
 else if(id==="c5"||id==="e2"){if(v)await p.locator("textarea").fill(v)}
 else if(id==="g1"){if(v[0]){await p.locator("#g1name").fill(v[0]);await p.locator("#g1phone").fill(v[1])}}
 else if(Array.isArray(v))for(const x of v)await click(p,id,x);
 else{await click(p,id,v);return}
 await p.locator("#next").click()}
async function walk(u,path){const p=await open(u),seen=[];await p.locator("#next").click();let i=1;
 for(const [id,v] of Object.entries(path.a)){await step(p,i);
  seen.push(norm(await p.locator("#app").evaluate(e=>[...e.querySelectorAll("h2,.hint,.opt,label,.offer,.row h4,.ends")].map(x=>x.textContent).join("|"))),norm(await p.locator("#step").textContent()));
  await answer(p,id,v);i++}
 await step(p,i);seen.push(norm(await p.locator("#app p").allTextContents().then(x=>x.join("|"))));return {p,seen,s:await st(p)}}
const T={};
for(const [name,path] of Object.entries(PATHS))T["Сквозной путь: "+name]=async()=>{
 const r=await walk(NEW,path);eq(r.s.i,path.n+1);eq(r.seen.at(-2),`Вопрос ${path.n} из ${path.n}`);eq(r.p.bad,[]);
 // Прежняя версия была без шага с контактами: сверяем всё остальное
 if(OLD){const {g1,...a}=path.a,o=await walk(OLD,{a}),txt=x=>x.filter(y=>!/^Вопрос \d/.test(y)&&!/Оставьте контакты/.test(y)),{g1name,g1phone,...ans}=r.s.a;eq(txt(r.seen),txt(o.seen),"тексты и порядок");eq(ans,o.s.a,"собранные ответы")}
 for(let i=path.n;i>=0;i--){await r.p.locator("#back").click();eq((await st(r.p)).i,i)}
 eq((await st(r.p)).a,r.s.a,"ответы после возврата")};
T["Личный расчёт для всех групп"]=async()=>{for(const f2 of ["m","f"])for(const f3 of ["lt30","30-44","45-59","60-74","75+"])for(const i of [11,18]){
 const g=async u=>{const p=await open(u,{i,a:{f2,f3,a1:"live"}}),x=norm(await p.locator(".offer").textContent());await p.close();return x};
 const n=await g(NEW);eq(/60 000/.test(n),i===18,"цена только во втором предложении");if(OLD)eq(n,await g(OLD))}};
T["Ветвления и пересчёт при возврате"]=async()=>{const p=await open(NEW);await p.locator("#next").click();
 eq(await p.locator("#step").textContent(),"Вопрос 1 из 22");eq(await p.locator("#lights i").count(),22);eq(await p.locator("#lights .lit").count(),1);
 await answer(p,"f2","m");await step(p,2);await answer(p,"f3","30-44");await step(p,3);await answer(p,"a1","live");await step(p,4);
 eq(await p.locator("#step").textContent(),"Вопрос 4 из 25");eq(await p.locator("#lights i").count(),25);eq(await p.locator("#lights .lit").count(),4);
 await p.locator("#back").click();eq(await p.locator('.opt[aria-pressed=true]').textContent(),"Буду жить сам(а) или с семьёй");
 await answer(p,"a1","invest");await step(p,4);eq(await p.locator("#lights i").count(),22);
 await p.close();
 for(const [v,yes] of [["Точно да",0],["Скорее да",0],["Не уверен(а)",1],["Скорее нет",1],["Точно нет",1]]){const z=await open(NEW,{i:17,a:{a1:"rent",b4:"never"}});await answer(z,"d1",["Точно да",v]);await z.waitForFunction(()=>window.S.i===18);eq(/При какой цене/.test(await q(z)),!!yes);await z.close()}};
T["Автопереход: двойной клик, отмена, сброс, Enter"]=async()=>{const p=await open(NEW,{i:1,a:{}});
 await p.locator('.opt[data-v="m"]').dblclick();await p.waitForTimeout(700);eq((await st(p)).i,1+1);eq((await st(p)).a,{f2:"m"});
 const fast=(...s)=>p.evaluate(s=>s.forEach(x=>document.querySelector(x).click()),s); // клики подряд, быстрее 250 мс
 await p.locator("#back").click();await fast('.opt[data-v="f"]',"#back");await p.waitForTimeout(400);eq((await st(p)).i,0);
 await fast("#next",'.opt[data-v="m"]',"header .rst");await p.waitForTimeout(400);eq(await st(p),{i:0,a:{}});
 await p.locator("#next").click();await p.locator("body").press("Enter");eq((await st(p)).i,1,"Enter не обходит вопрос")};
T["d1: переход после обеих групп, раскрытый блок и прокрутка целы"]=async()=>{const p=await open(NEW,{i:18,a:{a1:"live",b4:"lt1",f2:"f",f3:"45-59"}});
 await p.locator(".mods summary").click();await p.locator('[data-k=d1b][data-v="Скорее да"]').scrollIntoViewIfNeeded();const y=await p.evaluate(()=>scrollY);
 await click(p,"d1b","Скорее да");await p.waitForTimeout(400);eq((await st(p)).i,18);eq(await p.locator(".mods").evaluate(e=>e.open),true);eq(await p.evaluate(()=>scrollY),y);
 await click(p,"d1e","Точно нет");await step(p,19)};
T["Цены: порядок, равенство, ноль, границы"]=async()=>{const p=await open(NEW,{i:16,a:{a1:"live",b4:"lt1"}}),nx=p.locator("#next"),k=n=>"vwBvw"+n;
 eq(await nx.isDisabled(),true);for(const [n,v] of [[1,50000],[2,30000],[3,90000],[4,120000]])await range(p,k(n),v);
 eq(await nx.isDisabled(),true);eq(/не меньше предыдущей/.test(await p.locator("#err").textContent()),true);eq(await p.locator("[aria-invalid=true]").getAttribute("id"),"r_vwBvw2");eq(await p.locator("#r_vwBvw2").getAttribute("aria-describedby"),"err");
 await range(p,k(2),50000);eq(await nx.isDisabled(),false);eq(await p.locator("#err").textContent(),"");
 await p.locator("header .rst").click();await p.close();
 const z=await open(NEW,{i:16,a:{a1:"live",b4:"lt1"}});await z.locator("#r_vwBvw1").focus();await z.keyboard.press("ArrowLeft");eq((await st(z)).a.vwBvw1,0,"ноль с клавиатуры");
 await z.locator("#r_vwBvw2").click({position:{x:3,y:22}});eq((await st(z)).a.vwBvw2,0,"ноль нажатием");
 await z.locator("#r_vwBvw3").focus();await z.keyboard.press("ArrowRight");eq((await st(z)).a.vwBvw3,5000);await z.keyboard.press("End");eq((await st(z)).a.vwBvw3,300000);
 eq(await z.locator("#next").isDisabled(),true);await z.locator("#r_vwBvw4").focus();await z.keyboard.press("End");eq(await z.locator("#next").isDisabled(),false)};
T["d2: ноль и «Ни при какой цене» различаются"]=async()=>{const p=await open(NEW,{i:19,a:{a1:"live",b4:"lt1",d1b:"Точно да",d1e:"Точно нет"}});
 eq(await p.locator("#next").isDisabled(),true);await click(p,"d2","none");eq((await st(p)).a.d2,"none");eq(await p.locator("#v_d2").textContent(),"Ни при какой цене");
 await range(p,"d2",0);eq((await st(p)).a.d2,0);eq(await p.locator(".opt").getAttribute("aria-pressed"),"false");eq(await p.locator("#next").isDisabled(),false)};
T["Рейтинг: снятие, сдвиг, сброс"]=async()=>{const p=await open(NEW,{i:14,a:{a1:"live",b4:"lt1"}});for(const v of ["dx","life","mind"])await click(p,"c4",v);
 await click(p,"c4","dx");eq((await st(p)).a.c4,["life","mind"]);eq((await p.locator(".n").allTextContents()).join(","),",1,,2,,");eq(await p.locator("#next").isDisabled(),true);
 await p.locator("#rr").click();eq((await st(p)).a.c4,[]);for(const v of ["dx","life","chronic","mind","senior","gp"])await click(p,"c4",v);eq(await p.locator("#next").isDisabled(),false)};
T["d4: «Никого» взаимоисключающий"]=async()=>{const p=await open(NEW,{i:20,a:{a1:"live",b4:"lt1",d1e:"Точно да"}});await click(p,"d4","spouse");await click(p,"d4","nobody");eq((await st(p)).a.d4,["nobody"]);await click(p,"d4","kids18");eq((await st(p)).a.d4,["kids18"]);await click(p,"d4","kids18");eq(await p.locator("#next").isDisabled(),true)};
T["Контакты: по желанию, проверка полей, без обещания анонимности"]=async()=>{const p=await open(NEW,{i:21,a:{a1:"rent",b4:"never",d1e:"Точно да"}}),nx=p.locator("#next"),err=()=>p.locator("#err").textContent();
 eq(await q(p),"Оставьте контакты, чтобы получить новогодние подарки от RAAF Group");await p.locator("#g1name").fill("Анна");await nx.click();eq(await err(),"Укажите номер телефона.");eq((await st(p)).i,21);
 await p.locator("#g1phone").fill("12345");eq(await err(),"");await nx.click();eq(/не меньше 10 цифр/.test(await err()),true);
 await p.locator("#g1name").fill(" ");await p.locator("#g1phone").fill("87011234567");await nx.click();eq(await err(),"Укажите имя.");
 await p.locator("#g1name").fill('Анна "<b>');await p.locator("#g1phone").press("Enter");await step(p,22);
 await p.locator("#back").click();eq(await p.locator("#g1name").inputValue(),'Анна "<b>');eq(await p.locator("#g1phone").inputValue(),"87011234567");
 await p.locator("#g1name").fill("");await p.locator("#g1phone").fill("");await nx.click();await step(p,22);
 eq(/аноним/i.test(fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8")),false)};
T["Клавиатура и фокус"]=async()=>{const p=await open(NEW);await p.locator("summary").focus();await p.keyboard.press("Enter");eq((await st(p)).i,0);eq(await p.locator(".about").evaluate(e=>e.open),true);
 await p.locator("#next").focus();await p.keyboard.press("Enter");eq((await st(p)).i,1);eq(await p.evaluate(()=>document.activeElement.textContent),"Ваш пол");
 await p.keyboard.press("Tab");await p.keyboard.press("Space");await step(p,2);eq((await st(p)).a.f2,"m");eq(await p.evaluate(()=>document.activeElement.textContent),"Ваш возраст");await p.close();
 const t=await open(NEW,{i:15,a:{a1:"live",b4:"lt1"}});await t.locator("textarea").focus();await t.keyboard.type("а");await t.keyboard.press("Enter");await t.keyboard.type("б");eq((await st(t)).a.c5,"а\nб");eq((await st(t)).i,15)};
T["Нет демонстрационных элементов и внешних ссылок"]=async()=>{const s=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8")+fs.readFileSync(path.join(__dirname,"..","winter.css"),"utf8");eq(/jump|☰|fonts\.googleapis/.test(s),false);eq((s.match(/https?:\/\/[^"'\s]+/g)||[]).filter(x=>!x.includes("w3.org")),[])};
(async()=>{b=await chromium.launch();let bad=0;
 await Promise.all(Object.entries(T).map(async([n,f])=>{try{await f();console.log("✓",n)}catch(e){bad++;console.log("✗",n,"\n ",e.message.slice(0,600))}}));
 console.log(`${Object.keys(T).length-bad} из ${Object.keys(T).length} сценариев, проверок: ${checks}`);await b.close();process.exit(bad?1:0)})();
