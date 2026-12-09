/* ===== Galaxy extras: أصوات الكبسات + صوت مسح الباركود والتصوير + ألوان البرنامج =====
   ملف مستقل يعمل خارج الكود المشفّر. الإعدادات تُحفظ على الجهاز (localStorage: gx_ui). */
(function(){
  var KEY='gx_ui';
  var S={click:true, scan:true, cam:true, vol:0.5, theme:'default', speed:20, mode:'dark'};
  try{ var sv=JSON.parse(localStorage.getItem(KEY)||'{}'); for(var k in sv) S[k]=sv[k]; }catch(e){}
  function save(){ try{ localStorage.setItem(KEY,JSON.stringify(S)); }catch(e){} }

  /* ---------- محرك الأصوات (مولَّدة، بدون ملفات، تعمل بدون إنترنت) ---------- */
  var AC=null;
  function ctx(){ if(!AC){ var C=window.AudioContext||window.webkitAudioContext; if(!C) return null; AC=new C(); }
    if(AC.state==='suspended') AC.resume(); return AC; }
  function tone(f,dur,type,gain,at,f2){ var c=ctx(); if(!c) return; var t=c.currentTime+(at||0);
    var o=c.createOscillator(), g=c.createGain(); o.type=type||'sine';
    o.frequency.setValueAtTime(f,t); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t+dur);
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002,(gain||0.3)*S.vol),t+0.004);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+dur+0.02); }
  function noise(dur,gain,at,hp){ var c=ctx(); if(!c) return; var t=c.currentTime+(at||0);
    var n=Math.floor(c.sampleRate*dur), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
    for(var i=0;i<n;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
    var s=c.createBufferSource(); s.buffer=b; var f=c.createBiquadFilter(); f.type='highpass'; f.frequency.value=hp||1500;
    var g=c.createGain(); g.gain.value=(gain||0.4)*S.vol; s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); }

  var FX={
    click:function(){ tone(1800,0.035,'sine',0.12,0,1200); },             // نقرة خفيفة جداً
    scan:function(){ tone(2650,0.09,'square',0.10); },                      // بيب الباركود (مثل أجهزة الكاشير)
    cam:function(){ noise(0.05,0.55,0,2500); noise(0.07,0.45,0.09,1800); }  // صوت غالق الكاميرا
  };
  window.gxFx=function(n){ if(S[n]===false) return; try{ FX[n]&&FX[n](); }catch(e){} };

  /* ---------- صوت الكبسة ---------- */
  var lastClick=0;
  document.addEventListener('pointerdown',function(e){
    if(!S.click) return;
    var el=e.target.closest&&e.target.closest('button,.btn,[role="button"],a,input[type="checkbox"],input[type="radio"],select,label,[data-t],[data-v]');
    if(!el||el.disabled) return;
    var now=Date.now(); if(now-lastClick<40) return; lastClick=now;
    window.gxFx('click');
  },true);

  /* ---------- صوت مسح الباركود (مكتبة ZXing) ---------- */
  var lastScan=0;
  function scanned(){ var n=Date.now(); if(n-lastScan<900) return; lastScan=n; window.gxFx('scan'); if(navigator.vibrate) try{navigator.vibrate(40);}catch(e){} }
  function hookZX(){
    var Z=window.ZXing; if(!Z) return false;
    var protos=[]; ['BrowserCodeReader','BrowserMultiFormatReader','BrowserBarcodeReader','BrowserQRCodeReader'].forEach(function(n){ if(Z[n]&&Z[n].prototype) protos.push(Z[n].prototype); });
    protos.forEach(function(P){
      if(P.__gx) return; P.__gx=true;
      ['decodeContinuously','decodeFromVideoDevice','decodeFromConstraints','decodeFromStream','decodeFromInputVideoDeviceContinuously'].forEach(function(m){
        var orig=P[m]; if(typeof orig!=='function'||orig.__gx) return;
        var w=function(){ var a=Array.prototype.slice.call(arguments);
          for(var i=0;i<a.length;i++) if(typeof a[i]==='function'){ (function(fn,idx){ if(fn.__gx) return;
            var cb=function(res){ if(res) scanned(); return fn.apply(this,arguments); }; cb.__gx=true; a[idx]=cb; })(a[i],i); }
          return orig.apply(this,a); };
        w.__gx=true; P[m]=w; });
      ['decodeOnce','decodeOnceFromVideoDevice','decodeOnceFromConstraints','decodeOnceFromStream','decodeFromImage','decodeFromImageElement','decodeFromImageUrl'].forEach(function(m){
        var orig=P[m]; if(typeof orig!=='function'||orig.__gx) return;
        var w=function(){ var r=orig.apply(this,arguments); if(r&&r.then) r.then(function(x){ if(x) scanned(); },function(){}); return r; };
        w.__gx=true; P[m]=w; });
    });
    return true;
  }
  if(!hookZX()){ var tries=0, iv=setInterval(function(){ if(hookZX()||++tries>60) clearInterval(iv); },250); }
  if(window.BarcodeDetector&&BarcodeDetector.prototype.detect&&!BarcodeDetector.prototype.detect.__gx){
    var od=BarcodeDetector.prototype.detect;
    BarcodeDetector.prototype.detect=function(){ return od.apply(this,arguments).then(function(r){ if(r&&r.length) scanned(); return r; }); };
    BarcodeDetector.prototype.detect.__gx=true;
  }

  /* ---------- صوت التصوير: عند فتح الكاميرا وعند التقاط/اختيار صورة ---------- */
  if(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia){
    var gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia=function(c){ return gum(c).then(function(s){ if(c&&c.video) window.gxFx('cam'); return s; }); };
  }
  document.addEventListener('change',function(e){ var t=e.target;
    if(t&&t.type==='file'&&t.files&&t.files.length&&/image/.test(t.accept||'image')) window.gxFx('cam'); },true);

  /* ---------- ألوان البرنامج ---------- */
  var THEMES=[
    {id:'default',name:'الأصلي',c:'linear-gradient(135deg,#12307a,#2f6fe0)'},
    {id:'h270',name:'بنفسجي',h:270},{id:'h330',name:'وردي',h:330},{id:'h0',name:'أحمر',h:0},
    {id:'h28',name:'برتقالي',h:28},{id:'h45',name:'ذهبي',h:45},{id:'h145',name:'أخضر',h:145},
    {id:'h175',name:'فيروزي',h:175},{id:'h200',name:'سماوي',h:200},
    {id:'rainbow',name:'ألوان الطيف',c:'conic-gradient(red,orange,yellow,lime,cyan,blue,magenta,red)'}
  ];
  var VARS=['--h1','--h2','--pri','--acc'];
  var DARKV='--bg:#0d1426;--card:#151f38;--ink:#e8edf8;--mute:#9aa8c7;--line:#2a3858;--pri-ink:#0a1a3d;--gain:#5dd39a;--loss:#ff8b83;--warn:#3a3317';
  var LIGHTV='--bg:#f1f4fb;--card:#fff;--ink:#121b33;--mute:#5a6784;--line:#d8dff0;--pri-ink:#fff;--gain:#0b7a43;--loss:#b3261e;--warn:#fff4d6';
  var modeCss=document.createElement('style'); modeCss.id='gxModeCss'; document.head.appendChild(modeCss);
  var modeBusy=false;
  function applyMode(){ var r=document.documentElement; modeBusy=true;
    if(S.mode==='dark'||S.mode==='light'){ if(r.getAttribute('data-theme')!==S.mode) r.setAttribute('data-theme',S.mode); }
    else if(r.hasAttribute('data-theme')) r.removeAttribute('data-theme');
    modeBusy=false;
    var v=S.mode==='dark'?DARKV:S.mode==='light'?LIGHTV:'';
    modeCss.textContent=v?(':root{'+v.split(';').map(function(x){return x+'!important';}).join(';')+'}'):'';
    var m=document.querySelector('meta[name=theme-color]'); if(m) m.setAttribute('content',(S.mode==='light')?'#12307a':'#0b0d26'); }
  applyMode();
  /* البرنامج الداخلي قد يغيّر المظهر بنفسه: نرجّع اختيار المستخدم فوراً */
  new MutationObserver(function(){ if(!modeBusy&&(S.mode==='dark'||S.mode==='light')&&document.documentElement.getAttribute('data-theme')!==S.mode) applyMode(); })
    .observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  setInterval(function(){ if((S.mode==='dark'||S.mode==='light')&&document.documentElement.getAttribute('data-theme')!==S.mode) applyMode(); },1500);
  var root=document.documentElement, raf=0, hue=0, lastT=0;
  function isDark(){ var t=root.getAttribute('data-theme'); if(t) return t==='dark'; return matchMedia('(prefers-color-scheme: dark)').matches; }
  function setHue(h){ h=((h%360)+360)%360; var d=isDark();
    root.style.setProperty('--h1','hsl('+h+',62%,'+(d?16:24)+'%)');
    root.style.setProperty('--h2','hsl('+((h+28)%360)+',72%,'+(d?36:47)+'%)');
    root.style.setProperty('--pri',d?'hsl('+h+',100%,74%)':'hsl('+h+',70%,42%)');
    root.style.setProperty('--acc','hsl('+((h+150)%360)+',90%,56%)'); }
  function loop(t){ raf=requestAnimationFrame(loop); if(t-lastT<60) return;
    hue+=(t-lastT)/1000*(S.speed||20); lastT=t; setHue(hue); }
  function applyTheme(){
    cancelAnimationFrame(raf); raf=0;
    if(S.theme==='default'){ VARS.forEach(function(v){ root.style.removeProperty(v); }); return; }
    if(S.theme==='rainbow'){ lastT=performance.now(); raf=requestAnimationFrame(loop); return; }
    var th=THEMES.filter(function(x){return x.id===S.theme;})[0]; if(th) setHue(th.h);
  }
  applyTheme();
  document.addEventListener('visibilitychange',function(){ if(S.theme!=='rainbow') return;
    if(document.hidden){ cancelAnimationFrame(raf); raf=0; } else if(!raf){ lastT=performance.now(); raf=requestAnimationFrame(loop); } });
  new MutationObserver(function(){ if(S.theme!=='default'&&S.theme!=='rainbow') applyTheme(); }).observe(root,{attributes:true,attributeFilter:['data-theme']});

  /* ---------- لوحة الإعدادات ---------- */
  var css=document.createElement('style');
  css.textContent=
   '.gx-set{margin-top:16px;display:grid;place-items:center;width:42px;height:42px;border-radius:14px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff;cursor:pointer;flex:none}'
  +'.gx-set svg{width:21px;height:21px}'
  +'#gxSetP{position:fixed;inset:0;z-index:9000;background:rgba(5,8,25,.55);display:flex;align-items:flex-end;justify-content:center}'
  +'#gxSetP .bx{background:var(--card);color:var(--ink);width:100%;max-width:520px;border-radius:24px 24px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));max-height:85vh;overflow:auto;box-shadow:0 -8px 30px rgba(0,0,0,.3)}'
  +'#gxSetP h3{margin:0 0 12px;font-size:18px;font-weight:800;display:flex;justify-content:space-between;align-items:center}'
  +'#gxSetP .cl{border:0;background:var(--bg);color:var(--ink);border-radius:12px;padding:6px 14px;font:inherit;font-weight:700;cursor:pointer}'
  +'#gxSetP .sec{font-size:14px;color:var(--mute);font-weight:700;margin:14px 0 6px}'
  +'#gxSetP .rw{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:var(--bg);border-radius:14px;margin-bottom:8px}'
  +'#gxSetP .rw span{font-weight:700}'
  +'#gxSetP .tst{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer;margin-inline-start:auto}'
  +'.gx-sw{position:relative;width:50px;height:28px;flex:none}.gx-sw input{opacity:0;width:0;height:0;position:absolute}'
  +'.gx-sw i{position:absolute;inset:0;border-radius:99px;background:var(--line);transition:.2s;cursor:pointer}'
  +'.gx-sw i::after{content:"";position:absolute;top:3px;right:3px;width:22px;height:22px;border-radius:50%;background:#fff;transition:.2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}'
  +'.gx-sw input:checked+i{background:var(--pri)}.gx-sw input:checked+i::after{right:25px}'
  +'#gxSetP input[type=range]{width:100%;padding:0;border:0;background:none;box-shadow:none;accent-color:var(--pri)}'
  +'.gx-ths{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}'
  +'.gx-th{border:0;background:none;color:var(--ink);font:inherit;font-size:12px;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:0}'
  +'.gx-th b{width:42px;height:42px;border-radius:50%;display:block;border:3px solid transparent;box-shadow:0 2px 6px rgba(0,0,0,.2)}'
  +'.gx-th.on b{border-color:var(--ink)}'
  +'.gx-th[data-id=rainbow] b{animation:gxSpin 3s linear infinite}@keyframes gxSpin{to{transform:rotate(360deg)}}'
  +'.gx-mode{display:flex;gap:6px;background:var(--bg);padding:4px;border-radius:14px}'
  +'.gx-mode button{flex:1;border:0;background:none;color:var(--mute);font:inherit;font-weight:700;padding:9px 4px;border-radius:11px;cursor:pointer}'
  +'.gx-mode button.on{background:var(--pri);color:var(--pri-ink)}'
  +'@media print{.gx-set,#gxSetP{display:none!important}}';
  document.head.appendChild(css);

  function sw(id,on){ return '<label class="gx-sw"><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><i></i></label>'; }
  function openPanel(){
    var p=document.getElementById('gxSetP'); if(p) p.remove();
    p=document.createElement('div'); p.id='gxSetP'; p.className='noprint';
    var ths=THEMES.map(function(t){ var bg=t.c||('linear-gradient(135deg,hsl('+t.h+',62%,24%),hsl('+((t.h+28)%360)+',72%,47%))');
      return '<button type="button" class="gx-th'+(S.theme===t.id?' on':'')+'" data-id="'+t.id+'"><b style="background:'+bg+'"></b>'+t.name+'</button>'; }).join('');
    p.innerHTML='<div class="bx"><h3>الإعدادات<button type="button" class="cl">إغلاق</button></h3>'
     +'<div class="sec">الأصوات</div>'
     +'<div class="rw"><span>صوت الكبسات</span><button type="button" class="tst" data-fx="click">تجربة</button>'+sw('gxS1',S.click)+'</div>'
     +'<div class="rw"><span>صوت مسح الباركود</span><button type="button" class="tst" data-fx="scan">تجربة</button>'+sw('gxS2',S.scan)+'</div>'
     +'<div class="rw"><span>صوت التصوير</span><button type="button" class="tst" data-fx="cam">تجربة</button>'+sw('gxS3',S.cam)+'</div>'
     +'<div class="rw" style="display:block"><span>مستوى الصوت</span><input type="range" id="gxVol" min="0.1" max="1" step="0.05" value="'+S.vol+'"></div>'
     +'<div class="sec">المظهر</div><div class="gx-mode">'+[['dark','داكن'],['light','فاتح'],['auto','حسب الهاتف']].map(function(m){return '<button type="button" data-m="'+m[0]+'"'+(S.mode===m[0]?' class="on"':'')+'>'+m[1]+'</button>';}).join('')+'</div>'
     +'<div class="sec">ألوان البرنامج</div><div class="gx-ths">'+ths+'</div>'
     +'<div class="rw" id="gxSpdR" style="display:'+(S.theme==='rainbow'?'block':'none')+';margin-top:12px"><span>سرعة حركة الألوان</span><input type="range" id="gxSpd" min="5" max="90" step="5" value="'+S.speed+'"></div>'
     +'</div>';
    document.body.appendChild(p);
    p.addEventListener('click',function(e){ if(e.target===p||e.target.classList.contains('cl')) p.remove(); });
    p.querySelectorAll('.tst').forEach(function(b){ b.onclick=function(){ var n=b.getAttribute('data-fx'); try{FX[n]();}catch(e){} }; });
    p.querySelector('#gxS1').onchange=function(){ S.click=this.checked; save(); };
    p.querySelector('#gxS2').onchange=function(){ S.scan=this.checked; save(); };
    p.querySelector('#gxS3').onchange=function(){ S.cam=this.checked; save(); };
    p.querySelector('#gxVol').oninput=function(){ S.vol=+this.value; save(); };
    p.querySelector('#gxSpd').oninput=function(){ S.speed=+this.value; save(); };
    p.querySelectorAll('.gx-mode button').forEach(function(b){ b.onclick=function(){
      S.mode=b.getAttribute('data-m'); save(); applyMode(); applyTheme();
      p.querySelectorAll('.gx-mode button').forEach(function(x){ x.classList.toggle('on',x===b); }); }; });
    p.querySelectorAll('.gx-th').forEach(function(b){ b.onclick=function(){
      S.theme=b.getAttribute('data-id'); save(); applyTheme();
      p.querySelectorAll('.gx-th').forEach(function(x){ x.classList.toggle('on',x===b); });
      p.querySelector('#gxSpdR').style.display=S.theme==='rainbow'?'block':'none'; }; });
  }
  function addBtn(){
    var ex=document.getElementById('gxExit'); if(!ex||document.getElementById('gxSetBtn')) return;
    var b=document.createElement('button'); b.type='button'; b.id='gxSetBtn'; b.className='gx-set'; b.setAttribute('aria-label','الإعدادات');
    b.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg>';
    b.onclick=openPanel;
    b.style.marginInlineStart='auto'; ex.parentNode.insertBefore(b,ex); ex.style.marginInlineStart='8px';
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',addBtn); else addBtn();
  window.gxOpenSettings=openPanel;
})();
