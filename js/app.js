(function(){
  var d=document,root=d.documentElement;root.classList.add('js');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  // nav
  var nav=d.querySelector('.nav');
  addEventListener('scroll',function(){nav&&nav.classList.toggle('scrolled',scrollY>8)},{passive:true});
  var bt=d.querySelector('.burger'),mn=d.getElementById('mnav');
  if(bt&&mn){bt.addEventListener('click',function(){var o=bt.getAttribute('aria-expanded')==='true';bt.setAttribute('aria-expanded',!o);mn.hidden=o;});
    mn.addEventListener('click',function(e){if(e.target.closest('a')){bt.setAttribute('aria-expanded','false');mn.hidden=true;}});}

  // reveal
  var els=d.querySelectorAll('.rv');
  if('IntersectionObserver' in window&&!reduce){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}})},{rootMargin:'0px 0px -8% 0px',threshold:.08});
    els.forEach(function(el,i){el.style.transitionDelay=(Math.min(i%4,3)*70)+'ms';io.observe(el);});
  } else els.forEach(function(el){el.classList.add('in')});

  // ---- живая схема системы (иллюстрация) ----
  // Сценарий: время условное, текст — иллюстрация, а не данные клиентов.
  var steps=[
    {t:'09:41',x:'<b>Сайт</b> принял заявку на запись',n:['site'],w:[]},
    {t:'09:41',x:'<b>Бот</b> предложил клиенту время',n:['site','bot'],w:['w5']},
    {t:'09:42',x:'<b>ИИ-ассистент</b> ответил на вопрос о цене',n:['bot','ai'],w:['w2','w1']},
    {t:'09:42',x:'<b>CRM</b>: запись внесена в таблицу',n:['ai','crm'],w:['w3']},
    {t:'09:43',x:'<b>Мастеру</b> ушло уведомление',n:['ai','notify'],w:['w4']},
    {t:'18:00',x:'<b>Сводка дня</b> ушла владельцу',n:['crm','notify'],w:['w6']}
  ];
  var log=d.getElementById('sys-log'),sys=d.getElementById('sys');
  if(log&&sys){
    var all=function(sel){return sys.querySelectorAll(sel)};
    function hot(s){
      all('.hot').forEach(function(e){e.classList.remove('hot')});
      s.n.forEach(function(k){all('[data-node="'+k+'"]').forEach(function(e){e.classList.add('hot')})});
      s.w.forEach(function(k){all('[data-wire="'+k+'"]').forEach(function(e){e.classList.add('hot')})});
    }
    function push(s){
      [].forEach.call(log.children,function(li){li.classList.add('old')});
      var li=d.createElement('li');li.innerHTML='<time>'+s.t+'</time><span>'+s.x+'</span>';log.appendChild(li);
      while(log.children.length>5)log.removeChild(log.firstChild);
    }
    if(reduce){ steps.slice(0,5).forEach(push); hot({n:['site','bot','ai','crm','notify'],w:['w1','w2','w3','w4','w5','w6']}); }
    else {
      var i=0,running=true;
      var tick=function(){ if(running){var s=steps[i%steps.length];push(s);hot(s);i++;} setTimeout(tick,1900); };
      document.addEventListener('visibilitychange',function(){running=!document.hidden});
      setTimeout(tick,500);
    }
  }

  // preselect topic
  d.querySelectorAll('[data-topic]').forEach(function(a){a.addEventListener('click',function(){var v=a.getAttribute('data-topic');var c=d.querySelector('.chips input[value="'+v+'"]');if(c)c.checked=true;});});

  // ---- форма заявки ----
  // Режим 1 (сейчас): mailto-заглушка.
  // Режим 2 (когда будет рабочий Telegram-бот студии): задать data-endpoint="https://…" — адрес релея,
  //   который принимает JSON {name,contact,need,msg,page} и сам шлёт сообщение в бота. Токен бота в браузере не хранить!
  var f=d.getElementById('brief-form');
  if(f){f.addEventListener('submit',function(e){e.preventDefault();
    var note=f.querySelector('.f-note'),ok=true;
    if(f.elements.website&&f.elements.website.value)return; // ловушка для ботов
    ['name','contact'].forEach(function(n){var i=f.elements[n];var bad=!i.value.trim();i.setAttribute('aria-invalid',bad);if(bad)ok=false;});
    if(!f.elements.ok.checked){note.textContent='Отметьте согласие на обработку данных.';return;}
    if(!ok){note.textContent='Заполните имя и контакт.';return;}
    var need=[].map.call(f.querySelectorAll('input[name=need]:checked'),function(x){return x.value});
    var data={name:f.elements.name.value.trim(),contact:f.elements.contact.value.trim(),need:need,msg:f.elements.msg.value.trim(),page:location.href};
    function viaMail(){
      var body='Имя: '+data.name+'\nКонтакт: '+data.contact+'\nНужно: '+(need.join(', ')||'не выбрано')+'\n\n'+data.msg;
      location.href='mailto:'+f.dataset.mailto+'?subject='+encodeURIComponent("Заявка с сайта Yav' AI")+'&body='+encodeURIComponent(body);
      note.textContent='Открываем почтовое приложение с готовым письмом — останется нажать «Отправить».';
    }
    var ep=(f.dataset.endpoint||'').trim();
    if(!ep){viaMail();return;}
    note.textContent='Отправляем…';
    fetch(ep,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
      .then(function(r){if(!r.ok)throw 0;f.reset();note.textContent='Заявка отправлена. Ответим лично.';})
      .catch(viaMail);
  });}
})();
