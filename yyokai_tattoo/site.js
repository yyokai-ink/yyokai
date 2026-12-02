/* Спільна шапка, меню, соцмережі та логотип для academy.html і book.html */
(function(){
  var SOC=[
   ['Instagram','https://www.instagram.com/yyokai.tattoo?lqvp=MXhhNGJvNmZ5ZnljNQ==','<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".8" fill="#fff"/>'],
   ['Threads','https://www.threads.com/@yyokai.tattoo?igshid=NTc4MTIwNjQ2YQ==','<text x="12" y="17.5" text-anchor="middle" font-size="19" font-family="Arial,sans-serif" font-weight="700" fill="#fff" stroke="none">@</text>'],
   ['TikTok','https://www.tiktok.com/@yyokai.ink','<path d="M16.5 3c.3 2.3 1.7 3.9 4 4.1v3c-1.5 0-2.9-.5-4-1.3v6.4a5.7 5.7 0 1 1-5.7-5.7c.3 0 .6 0 .9.1v3.1a2.7 2.7 0 1 0 1.8 2.5V3z" fill="#fff" stroke="none"/>'],
   ['YouTube','https://youtube.com/@darkarchive_docs?si=tFIle6sLPRQXtyrh','<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9l5 3-5 3z" fill="#fff"/>'],
   ['Pinterest','https://pin.it/1THPh2kh9','<circle cx="12" cy="12" r="9"/><text x="12" y="16.5" text-anchor="middle" font-size="12" font-weight="700" font-family="Georgia,serif" fill="#fff" stroke="none">P</text>'],
   ['Telegram','https://t.me/yyokai_ink','<path d="M21.5 3.5L2.5 10.8l6 2.2 2 6.4 3.2-3.9 5.2 3.8z"/><path d="M8.5 13l9-6.5"/>']];
  var links=[['Головна','./'],['Про майстра','./#about'],['Портфоліо','portfolio.html'],['Ціни','./#price'],['Вільні ескізи','esciz.html'],['Academy','academy.html'],['Функції','./#tools'],['Запис на сеанс','book.html'],['Контакти','./#map']];
  document.body.insertAdjacentHTML('afterbegin',
   '<header class="hdr"><a href="./" class="logo">YYOKAI</a><nav><a href="academy.html" aria-label="Кабінет Academy"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 21c.8-4.4 4.4-6.6 8.5-6.6s7.7 2.2 8.5 6.6"/></svg></a><button class="pill w" id="mb" type="button">Меню</button></nav></header>'+
   '<nav class="menu" id="menu">'+links.map(function(l){return '<a href="'+l[1]+'">'+l[0]+'</a>'}).join('')+'</nav>');
  document.body.insertAdjacentHTML('beforeend','<footer class="sf"><b>YYOKAI</b>Студія Timeline, Львів<div class="so"></div>© 2026 YYOKAI Tattoo</footer>');
  document.querySelectorAll('.so').forEach(function(b){b.innerHTML=SOC.map(function(x){return '<a href="'+x[1]+'" target="_blank" rel="noopener" aria-label="'+x[0]+'"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8">'+x[2]+'</svg></a>'}).join('')});
  var m=document.getElementById('menu'),b=document.getElementById('mb');
  function tm(){m.classList.toggle('on');document.body.classList.toggle('lock');b.textContent=m.classList.contains('on')?'Закрити':'Меню'}
  b.addEventListener('click',tm);
  addEventListener('keydown',function(e){if(e.key==='Escape'&&m.classList.contains('on'))tm()});
  var A=window.YY_AUDIO;
  if(A){
    var au=new Audio();au.src=A.src;au.loop=true;au.preload='none';
    var sb=document.createElement('button');sb.type='button';sb.className='snd muted';sb.setAttribute('aria-label','Музика');
    sb.innerHTML='<svg class="on" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><path d="M4 9v6h4l5 5V4L8 9H4z"/><path d="M16 8a5 5 0 0 1 0 8"/></svg><svg class="off" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6"><path d="M4 9v6h4l5 5V4L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>';
    var nv=document.querySelector('.hdr nav');nv.insertBefore(sb,nv.firstChild);
    var ic=function(){sb.classList.toggle('muted',au.paused)};
    sb.addEventListener('click',function(){if(au.paused){au.play().catch(function(){})}else{au.pause()}});
    au.addEventListener('play',ic);au.addEventListener('pause',ic);
    if(A.auto){var t=function(){au.play().catch(function(){})};addEventListener('scroll',t,{once:true,passive:true});addEventListener('touchstart',t,{once:true,passive:true})}
  }
  var i=new Image();i.onload=function(){document.documentElement.style.setProperty('--logo',"url('logo.png')");document.documentElement.classList.add('has-logo')};i.src='logo.png';
})();
