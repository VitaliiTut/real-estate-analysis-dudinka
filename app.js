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

  // Motion extras (mouse devices, motion allowed)
  var fine=matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Pause the always-running hero animations when the hero is off-screen
  var heroEl=d.querySelector('.hero');
  if(heroEl && !reduce && 'IntersectionObserver' in window){
    var offTargets=[d.querySelector('.showcase-wrap'), d.querySelector('.hero-grid-bg')];
    new IntersectionObserver(function(es){
      var off=!es[0].isIntersecting;
      offTargets.forEach(function(t){ if(t) t.classList.toggle('beam-off', off); });
    }).observe(heroEl);
  }
  if(fine && !reduce){
    // Spotlight on service / work cards
    var raf=0;
    d.addEventListener('pointermove',function(e){
      var c=e.target.closest && e.target.closest('.spot');
      if(!c) return;
      if(raf) return;
      raf=requestAnimationFrame(function(){
        raf=0;
        var r=c.getBoundingClientRect();
        c.style.setProperty('--mx',(e.clientX-r.left)+'px');
        c.style.setProperty('--my',(e.clientY-r.top)+'px');
      });
    },{passive:true});
    // Cold glow drifts slightly after the cursor inside the hero
    if(heroEl){
      var gRaf=0;
      heroEl.addEventListener('pointermove',function(e){
        if(gRaf) return;
        gRaf=requestAnimationFrame(function(){
          gRaf=0;
          var r=heroEl.getBoundingClientRect();
          var nx=(e.clientX-r.left)/r.width-0.5, ny=(e.clientY-r.top)/r.height-0.5;
          heroEl.style.setProperty('--gx',(nx*46).toFixed(1)+'px');
          heroEl.style.setProperty('--gy',(ny*30).toFixed(1)+'px');
        });
      },{passive:true});
    }
  }

  // Reviews: only entries with approved === true are shown
  var revList=d.getElementById('rev-list'), revEmpty=d.getElementById('rev-empty');
  if(revList && window.fetch){
    fetch('reviews.json',{cache:'no-cache'}).then(function(r){ return r.ok?r.json():[]; }).then(function(arr){
      if(!Array.isArray(arr)) return;
      var ok=arr.filter(function(x){ return x && x.approved===true && typeof x.text==='string' && x.text.trim() && typeof x.name==='string' && x.name.trim(); });
      if(!ok.length) return;
      if(revEmpty) revEmpty.hidden=true;
      ok.forEach(function(x){
        var card=d.createElement('article'); card.className='rev-card';
        var n=Math.max(1,Math.min(5,parseInt(x.rating,10)||5));
        var st=d.createElement('div'); st.className='rev-stars'; st.setAttribute('aria-label','Оценка '+n+' из 5');
        st.appendChild(d.createTextNode('★'.repeat(n)));
        if(n<5){ var dim=d.createElement('i'); dim.textContent='★'.repeat(5-n); st.appendChild(dim); }
        var tx=d.createElement('p'); tx.className='rev-text'; tx.textContent=x.text.trim();
        var who=d.createElement('div'); who.className='rev-who';
        var b=d.createElement('b'); b.textContent=x.name.trim(); who.appendChild(b);
        if(typeof x.project==='string' && x.project.trim()) who.appendChild(d.createTextNode(' · '+x.project.trim()));
        card.appendChild(st); card.appendChild(tx); card.appendChild(who);
        revList.appendChild(card);
      });
    }).catch(function(){});
  }

  // Review form -> FormSubmit on hello@yavai.ru (moderated before publishing)
  var rf=d.getElementById('review-form');
  if(rf){
    rf.addEventListener('submit',function(e){
      e.preventDefault();
      var note=rf.querySelector('.f-note'), btn=rf.querySelector('button[type=submit]');
      if(rf.elements.website && rf.elements.website.value) return;
      var name=rf.elements.name.value.trim(), text=rf.elements.text.value.trim();
      if(!name||!text){ note.textContent='Заполните имя и текст отзыва.'; return; }
      if(!rf.elements.ok.checked){ note.textContent='Отметьте согласие на публикацию и обработку данных.'; return; }
      var data={
        name:name,
        rating:(rf.querySelector('input[name=rating]:checked')||{}).value||'5',
        text:text,
        contact:rf.elements.contact.value.trim()||'не указан',
        page:location.href,
        _subject:'Отзыв с сайта yavai.ru — на проверку',
        _template:'table',
        _captcha:'false',
        _honey:''
      };
      function viaMail(){
        var body='Имя: '+data.name+'\nОценка: '+data.rating+'/5\nКонтакт: '+data.contact+'\n\n'+data.text;
        location.href='mailto:'+(rf.dataset.mailto||'hello@yavai.ru')+'?subject='+encodeURIComponent(data._subject)+'&body='+encodeURIComponent(body);
      }
      function fail(){
        note.innerHTML='Не получилось отправить автоматически. Напишите на <a href="mailto:hello@yavai.ru">hello@yavai.ru</a>.';
        viaMail();
      }
      if(btn) btn.disabled=true;
      note.textContent='Отправляем…';
      function postReview(url,payload){
        return fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)})
          .then(function(r){ return r.json().then(function(j){return {ok:r.ok,j:j};}).catch(function(){return {ok:r.ok,j:null};}); })
          .then(function(res){
            var j=res.j||{};
            if(!res.ok||j.success===false||j.success==='false') throw 0;
          });
      }
      function doneReview(){
        rf.reset();
        note.textContent='Спасибо! Отзыв отправлен на проверку и появится на сайте после модерации.';
      }
      var review={kind:'review',name:data.name,rating:data.rating,text:data.text,contact:data.contact==='не указан'?'':data.contact,page:data.page,website:(rf.elements.website&&rf.elements.website.value)||''};
      postReview('https://chat.yavai.ru/api/brief',review)
        .then(doneReview)
        .catch(function(){ var ep=(rf.dataset.endpoint||'').trim(); if(!ep) throw 0; return postReview(ep,data).then(doneReview); })
        .catch(fail)
        .then(function(){ if(btn) btn.disabled=false; });
    });
  }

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
    // Сначала свой обработчик на chat.yavai.ru (копия на почту, уведомление в Telegram, подтверждение клиенту).
    // Если он недоступен — прежний FormSubmit на hello@yavai.ru, затем запасной путь mailto.
    var own='https://chat.yavai.ru/api/brief';
    var ep=(f.dataset.endpoint||'').trim();
    function post(url,payload){
      return fetch(url,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)})
        .then(function(r){ return r.json().then(function(j){return {ok:r.ok,j:j};}).catch(function(){return {ok:r.ok,j:null};}); })
        .then(function(res){
          var j=res.j||{};
          if(!res.ok||j.success===false||j.success==='false') throw 0;
        });
    }
    function done(){
      f.reset();
      note.textContent='Спасибо, заявка получена. Ответим в течение 2 часов в рабочее время (9:00–21:00 МСК): уточним задачу и пришлём предложение.';
    }
    if(btn) btn.disabled=true;
    note.textContent='Отправляем…';
    var brief={name:data.name,contact:data.contact,need:data.need,msg:data.msg,source:data.source,page:data.page,kind:'brief',website:(f.elements.website&&f.elements.website.value)||''};
    post(own,brief)
      .then(done)
      .catch(function(){ if(!ep) throw 0; return post(ep,data).then(done); })
      .catch(fail)
      .then(function(){ if(btn) btn.disabled=false; });
  });
})();
