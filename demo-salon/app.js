(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const S=[["Маникюр + покрытие","2 400 ₽ · 90 мин"],["Ламинирование бровей","1 900 ₽ · 60 мин"],["Стрижка + укладка","3 200 ₽ · 75 мин"],["Окрашивание волос","5 800 ₽ · 150 мин"]];
const st={s:0,d:0,t:null},dn=$("#days"),sl=$("#slots"),dlg=$("#dlg");
const now=new Date(),fmt=(d,o)=>d.toLocaleDateString("ru-RU",o);
const days=[];
for(let i=0;days.length<3&&i<5;i++){const d=new Date(now);d.setDate(now.getDate()+i);const h=[];
for(let m=600;m<=1230;m+=30){if(i==0&&m<=now.getHours()*60+now.getMinutes()+60)continue;h.push(m)}
if(h.length)days.push({d,h,i})}
const lab=x=>x.i==0?"Сегодня":x.i==1?"Завтра":fmt(x.d,{weekday:"short",day:"numeric"});
const tm=m=>String(m/60|0).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const busy=(m,d,s)=>((m/30)*7+d*3+s*5)%4==0;
function free(s,x){return x.h.filter(m=>!busy(m,x.i,s))}
function pick(){const f=free(st.s,days[st.d]);if(!f.includes(st.t))st.t=f[0]}
function draw(){
dn.innerHTML=days.map((x,k)=>'<button type="button" role="tab" aria-selected="'+(k==st.d)+'" data-d="'+k+'">'+lab(x)+"</button>").join("");
const x=days[st.d];pick();
sl.innerHTML=x.h.slice(0,6).map(m=>{const b=busy(m,x.i,st.s);return '<label><input type="radio" name="t" value="'+m+'"'+(b?" disabled":"")+(m==st.t?" checked":"")+"><span>"+tm(m)+"</span></label>"}).join("");
sum()}
function when(){const x=days[st.d];return lab(x)+", "+tm(st.t)}
function sum(){const v=S[st.s];$("#sum1").textContent="Записаться: "+when();$("#sum2").textContent=v[0]+" · "+v[1]+" (демо)"}
document.addEventListener("change",e=>{const t=e.target;if(t.name=="s"){st.s=+t.value;draw()}if(t.name=="t"){st.t=+t.value;sum()}});
dn.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;st.d=+b.dataset.d;st.t=null;draw()});
$$(".pl button").forEach(b=>b.onclick=()=>{st.s=+b.dataset.s;$$("input[name=s]")[st.s].checked=true;draw();$("#book").scrollIntoView({block:"start"})});
$("#go").onclick=()=>{$("#f-s").value=S[st.s][0]+" · "+S[st.s][1];$("#f-t").value=when();$("#note").textContent="";if(dlg.showModal)dlg.showModal()};
$("#cl").onclick=()=>dlg.close();
dlg.addEventListener("click",e=>{if(e.target==dlg)dlg.close()});
$("#f").addEventListener("submit",e=>{e.preventDefault();$("#note").textContent="Это демо: заявка никуда не отправляется, данные не сохраняются. На настоящем сайте заявка придёт администратору."});
draw();
})();
