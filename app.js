(function(){
  var d=document, root=d.documentElement;
  root.classList.add('js');
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sticky header state
  var nav=d.querySelector('.nav');
  addEventListener('scroll',function(){
    if(nav) nav.classList.toggle('scrolled', scrollY > 10);
  },{passive:true});

  // Mobile menu
  var bt=d.querySelector('.burger'), mn=d.getElementById('mnav');
  if(bt && mn){
    bt.addEventListener('click',function(){
      var o=bt.getAttribute('aria-expanded')==='true';
      bt.setAttribute('aria-expanded', String(!o));
      mn.hidden=o;
    });
    mn.addEventListener('click',function(e){
      if(e.target.closest('a')){
        bt.setAttribute('aria-expanded','false');
        mn.hidden=true;
      }
    });
  }

  // Interactive hero console tabs (Сайт / Telegram-бот / Заявки)
  var consoleEl=d.getElementById('hero-console');
  if(consoleEl){
    var tabs=consoleEl.querySelectorAll('.sc-tab');
    var panels=consoleEl.querySelectorAll('.sc-panel');
    function activateTab(key){
      tabs.forEach(function(t){
        var on=t.getAttribute('data-tab')===key;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      });
      panels.forEach(function(p){
        p.classList.toggle('active', p.getAttribute('data-panel')===key);
      });
    }
    tabs.forEach(function(t){
      t.addEventListener('click',function(){
        activateTab(t.getAttribute('data-tab'));
      });
    });
    var qTab=new URLSearchParams(location.search).get('tab');
    if(qTab && consoleEl.querySelector('[data-tab="'+qTab+'"]')){
      activateTab(qTab);
    }
  }

  // Smooth scroll reveal (with immediate visibility for elements in viewport)
  var els=d.querySelectorAll('.rv');
  if('IntersectionObserver' in window && !reduce){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){
        if(e.isIntersecting){
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      });
    },{rootMargin:'0px 0px -4% 0px', threshold:0.04});
    els.forEach(function(el,i){
      el.style.transitionDelay=(Math.min(i%3,2)*65)+'ms';
      io.observe(el);
    });
  } else {
    els.forEach(function(el){ el.classList.add('in'); });
  }

  // Preselect service chip
  d.querySelectorAll('[data-topic]').forEach(function(a){
    a.addEventListener('click',function(){
      var v=a.getAttribute('data-topic');
      var c=d.querySelector('.chips input[value="'+v+'"]');
      if(c) c.checked=true;
    });
  });

  // Working application form -> FormSubmit AJAX on hello@yavai.ru with mailto fallback
  var f=d.getElementById('brief-form');
  if(!f) return;
  f.addEventListener('submit',function(e){
    e.preventDefault();
    var note=f.querySelector('.f-note'), btn=f.querySelector('button[type=submit]'), ok=true;
    if(f.elements.website && f.elements.website.value) return;
    ['name','contact'].forEach(function(n){
      var i=f.elements[n], bad=!i.value.trim();
      i.setAttribute('aria-invalid', String(bad));
      if(bad) ok=false;
    });
    if(!f.elements.ok.checked){ note.textContent='Отметьте согласие на обработку данных.'; return; }
    if(!ok){ note.textContent='Заполните имя и контакт.'; return; }
    var need=[].map.call(f.querySelectorAll('input[name=need]:checked'),function(x){return x.value;});
    var data={
      name:f.elements.name.value.trim(),
      contact:f.elements.contact.value.trim(),
      need:need.join(', ')||'не выбрано',
      msg:f.elements.msg.value.trim(),
      source:(f.elements.source&&f.elements.source.value||'').trim(),
      page:location.href,
      _subject:'Заявка с сайта yavai.ru',
      _template:'table',
      _captcha:'false',
      _honey:''
    };
    function viaMail(){
      var body='Имя: '+data.name+'\nКонтакт: '+data.contact+'\nНужно: '+data.need+'\nОткуда узнали: '+(data.source||'не указано')+'\n\n'+data.msg;
      location.href='mailto:'+(f.dataset.mailto||'hello@yavai.ru')+'?subject='+encodeURIComponent('Заявка с сайта yavai.ru')+'&body='+encodeURIComponent(body);
    }
    function fail(){
      note.innerHTML='Не получилось отправить автоматически. Напишите на <a href="mailto:hello@yavai.ru">hello@yavai.ru</a>.';
      viaMail();
    }
    var ep=(f.dataset.endpoint||'').trim();
    if(!ep){ fail(); return; }
    if(btn) btn.disabled=true;
    note.textContent='Отправляем…';
    fetch(ep,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(data)})
      .then(function(r){ return r.json().then(function(j){return {ok:r.ok,j:j};}).catch(function(){return {ok:r.ok,j:null};}); })
      .then(function(res){
        var j=res.j||{};
        if(!res.ok||j.success===false||j.success==='false') throw 0;
        f.reset();
        note.textContent='Спасибо, заявка ушла. Ответим в течение дня.';
      })
      .catch(fail)
      .then(function(){ if(btn) btn.disabled=false; });
  });
})();
