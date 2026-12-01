const $=s=>document.querySelector(s);
const money=cents=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(cents/100);
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let products=[];
let stripeReady=false;
let currentUser=null;
let cart=JSON.parse(localStorage.getItem('pequenos-cart')||localStorage.getItem('wonderlearn-cart')||'[]');
const api=async(url,options={})=>{const response=await fetch(url,options),data=await response.json();if(!response.ok){const error=new Error(data.error||'Erro na solicitação');error.status=response.status;throw error}return data};
const fadeObserver='IntersectionObserver'in window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches?new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');fadeObserver.unobserve(entry.target)}}),{threshold:.12}):null;
function observeFadeTargets(elements){if(!fadeObserver)return;elements.forEach(element=>{if(!element.classList.contains('fade-on-scroll')){element.classList.add('fade-on-scroll');fadeObserver.observe(element)}})}
const monthNames=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const currentMonth=new Date().getMonth();
const currentYear=new Date().getFullYear();
let seasonalMonth=currentMonth;
let previewModalProduct,previewModalPages=[],previewModalIndex=0,touchStartX=null;
function findThemeProduct(theme){return products.find(p=>normalizeTheme(p.subject)===normalizeTheme(theme))||products.find(p=>productMatchesTheme(p,theme))}
let panelsOnly=location.hash==='#paineis-interativos';
window.addEventListener('hashchange',()=>{
 const hash=location.hash;
 if(!['#acervo','#paineis-interativos','#inicio',''].includes(hash))return;
 panelsOnly=hash==='#paineis-interativos';
 $('#search').value='';$('#filter-subject').value='';render();
});
function render(){
 $('#paineis-interativos').textContent=panelsOnly?'Painéis interativos':'Loja de PDFs';
 $('#empty-state h3').textContent=panelsOnly?'Nenhum painel interativo encontrado':'Este espaço está esperando as próximas atividades';
 $('#empty-state-message').textContent=panelsOnly?'Você pode pedir um aviso para quando houver novidades neste acervo.':'Não encontramos materiais com esses filtros. Quer receber um aviso quando houver novidades?';
 const query=normalizeTheme($('#search').value),subject=$('#filter-subject').value;
 const list=products.filter(p=>(!panelsOnly||[p.subject,p.title].some(value=>/\b(painel interativo|paineis interativos)\b/.test(normalizeTheme(value))))&&(!subject||productMatchesTheme(p,subject))&&(!query||normalizeTheme([p.title,p.subject,p.description,p.grade].join(' ')).includes(query)));
 $('#material-count').textContent=`${list.length} ${list.length===1?'material':'materiais'}`;$('#empty-state').hidden=list.length>0;
 renderCards($('#material-grid'),list);
 const calendars=products.filter(p=>/\bcalendarios?\b/.test(normalizeTheme([p.subject,p.title].join(' '))));
 renderCards($('#calendar-products'),calendars);
 $('#calendar-products').hidden=!calendars.length;
}
function renderCards(grid,list){
grid.innerHTML=list.map(p=>`<article class="material"><button class="material-cover" type="button" data-preview="${safe(p.id)}" aria-label="Ver capa e prévia de ${safe(p.title)}">${(p.coverUrl||p.previewUrls?.[0])?`<img src="${safe(p.coverUrl||p.previewUrls[0])}" alt="Capa de ${safe(p.title)}" loading="lazy">`:`<span class="cover-fallback">${safe(p.title)}</span>`}</button><div class="product-body">
   <span class="product-stage">${[p.level,p.grade].filter(Boolean).map(safe).join(' · ')}</span>
   <h3>${safe(p.title)}</h3>
   <span class="product-format">${p.pageCount>0?safe(p.pageCount)+(Number(p.pageCount)===1?' página · ':' páginas · '):''}PDF</span>
   <div class="product-footer">
     <strong class="product-price">${money(p.price)}</strong>
     <button class="product-buy" type="button" data-add="${safe(p.id)}">Adicionar ao carrinho</button>
     <button class="product-preview" type="button" data-preview="${safe(p.id)}">Ver prévia</button>
   </div>
 </div></article>`).join('');
 grid.querySelectorAll('[data-preview]').forEach(button=>button.onclick=()=>openProductPreview(button.dataset.preview));grid.querySelectorAll('[data-add]').forEach(button=>button.onclick=()=>{addToCart(button.dataset.add);showCart()});observeFadeTargets(grid.querySelectorAll('.material'));
}
function saveCart(){localStorage.setItem('pequenos-cart',JSON.stringify(cart));$('#cart-count').textContent=cart.length}
function addToCart(id){if(products.some(p=>p.id===id)&&!cart.includes(id))cart.push(id);saveCart()}
function showCart(){const items=cart.map(id=>products.find(p=>p.id===id)).filter(Boolean);$('#cart-items').innerHTML=items.length?items.map(p=>`<div class="cart-line"><span>${safe(p.title)}</span><strong>${money(p.price)}</strong><button data-remove="${p.id}" aria-label="Remover ${safe(p.title)}">×</button></div>`).join(''):'<p>Seu carrinho está vazio.</p>';$('#cart-total').textContent='Total: '+money(items.reduce((sum,p)=>sum+p.price,0));$('#checkout-button').disabled=!items.length||!stripeReady;$('#cart-message').textContent=stripeReady?'':'O pagamento está sendo configurado. Tente novamente em breve.';$('#cart-items').querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart=cart.filter(id=>id!==b.dataset.remove);saveCart();showCart()});if(!$('#cart-dialog').open)$('#cart-dialog').showModal()}
function openThemeAlert(theme){$('#theme-alert-name').value=theme;$('#theme-alert-description').textContent=theme==='novos materiais'?'Avise-me quando novas atividades forem publicadas.':`Avise-me quando houver materiais de ${theme}.`;$('#theme-alert-message').textContent='';$('#theme-alert-dialog').showModal()}
$('#search').oninput=render;$('#filter-subject').onchange=render;
const factsToggle=$('#hero-facts-toggle');factsToggle.onclick=()=>{const paused=$('.hero-facts').classList.toggle('is-paused');factsToggle.setAttribute('aria-pressed',String(paused));factsToggle.textContent=paused?'Retomar':'Pausar';factsToggle.setAttribute('aria-label',paused?'Retomar movimento da faixa':'Pausar movimento da faixa')};
$('#clear-filters').onclick=()=>{$('#search').value='';$('#filter-subject').value='';render()};

$('#cart-button').onclick=showCart;$('#close-cart').onclick=()=>$('#cart-dialog').close();
$('#empty-alert-link').onclick=event=>{event.preventDefault();openThemeAlert(panelsOnly?'Painéis interativos':'novos materiais')};
$('#footer-alert-link').onclick=event=>{event.preventDefault();openThemeAlert('novos materiais')};
$('#month-toggle').onclick=()=>{seasonalMonth=(seasonalMonth+1)%12;updateSubjects();renderSeasonal()};
$('#close-theme-alert').onclick=()=>$('#theme-alert-dialog').close();
$('#theme-alert-form').onsubmit=async event=>{event.preventDefault();const button=event.currentTarget.querySelector('[type=submit]');button.disabled=true;try{await api('/api/theme-alerts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({theme:$('#theme-alert-name').value,contact:$('#theme-alert-contact').value})});$('#theme-alert-message').textContent='Contato salvo. Avisaremos quando o material estiver disponível.'}catch(error){$('#theme-alert-message').textContent=error.message}finally{button.disabled=false}};
$('#checkout-button').onclick=async()=>{const button=$('#checkout-button');button.disabled=true;try{if(!currentUser){location.assign('/account?retorno=checkout');return}const result=await api('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productIds:cart})});location.assign(result.url)}catch(error){if(error.status===401){location.assign('/account?retorno=checkout');return}$('#cart-message').textContent=error.message;button.disabled=false}};
const iconPaths={
  book:'<path d="M12 7v14"/><path d="M3 18V5a2 2 0 0 1 2-2h3a4 4 0 0 1 4 4 4 4 0 0 1 4-4h3a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-4a4 4 0 0 0-4 2 4 4 0 0 0-4-2H4a1 1 0 0 1-1-1Z"/>',
  calendar:'<path d="M8 2v4"/><path d="M16 2v4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 10h18"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
  leaf:'<path d="M11 20A7 7 0 0 1 4 13c0-6 8-10 16-9 1 8-3 16-9 16Z"/><path d="M8 16c2-2 5-4 9-6"/>',
  party:'<path d="M5.8 11.3 2 22l10.7-3.8"/><path d="m4 3 1 2"/><path d="m22 8-2 .5"/><path d="m14 2 .5 2"/><path d="m5 8 2 1"/><path d="m19 3 .5 2"/><path d="M12.3 14.7 21 6"/><path d="M17 4 20 7"/>',
  users:'<path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sparkles:'<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z"/>',
  globe:'<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/>',
  pencil:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z"/><path d="m15 5 3 3"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h8"/>'
};
const svgIcon=name=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.calendar}</svg>`;
const fmtDay=(year,month,day)=>new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit'}).format(new Date(year,month,day));
function easterSunday(year){const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31)-1,day=(h+l-7*m+114)%31+1;return new Date(year,month,day)}
function nthWeekday(year,month,weekday,nth){const first=new Date(year,month,1).getDay();return 1+(weekday-first+7)%7+(nth-1)*7}
function seasonThemes(month,year){
  const easter=easterSunday(year),carnival=new Date(easter);carnival.setDate(carnival.getDate()-47);
  const easterText=fmtDay(easter.getFullYear(),easter.getMonth(),easter.getDate());
  const carnivalText=fmtDay(carnival.getFullYear(),carnival.getMonth(),carnival.getDate());
  const mothersDay=fmtDay(year,4,nthWeekday(year,4,0,2));
  const fathersDay=fmtDay(year,7,nthWeekday(year,7,0,2));
  const item=(name,date,icon)=>({name,date,icon});
  const anytime='Ao longo do mês';
  return [
    [item('Dia da Paz','01/01','heart'),item('Volta às aulas','Data variável','book')],
    [item('Acolhimento',anytime,'heart'),item('Carnaval',carnivalText,'party')],
    [item('Dia da Mulher','08/03','users'),item('Dia da Escola','15/03','book'),item('Dia da Poesia','21/03','pencil'),item('Dia da Água','22/03','globe')],
    [item('Dia do Livro Infantil','18/04','book'),item('Tiradentes','21/04','calendar'),item('Descobrimento do Brasil','22/04','globe'),item('Dia dos Povos Indígenas','19/04','users'),item('Páscoa',easterText,'sparkles')],
    [item('Dia do Trabalho','01/05','users'),item('Abolição','13/05','book'),item('Dia das Mães',mothersDay,'heart'),item('Dia da Família','15/05','users')],
    [item('Meio Ambiente','05/06','leaf'),item('Festa Junina','24/06','party'),item('Dia dos Namorados','12/06','heart')],
    [item('Revisão',anytime,'pencil'),item('Dia do Amigo','20/07','users')],
    [item('Dia dos Pais',fathersDay,'heart'),item('Dia do Estudante','11/08','book'),item('Folclore','22/08','sparkles')],
    [item('Independência','07/09','globe'),item('Dia da Árvore','21/09','leaf'),item('Primavera','22/09','sparkles'),item('Setembro Amarelo',anytime,'heart')],
    [item('Dia dos Animais','04/10','heart'),item('Dia das Crianças','12/10','sparkles'),item('Dia do Professor','15/10','book'),item('Saci/Halloween','31/10','sparkles')],
    [item('Finados','02/11','heart'),item('Proclamação da República','15/11','globe'),item('Dia da Bandeira','19/11','globe'),item('Consciência Negra','20/11','users')],
    [item('Direitos Humanos','10/12','users'),item('Natal','25/12','sparkles'),item('Encerramento do ano',anytime,'party')]
  ][month];
}
function seasonalYear(){return currentYear+(seasonalMonth<currentMonth?1:0)}
function normalizeTheme(value){return String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim()}
const themeStopWords=new Set(['a','as','ao','aos','da','das','de','do','dos','e','em','na','nas','no','nos','o','os','para','por']);
function themeWords(value){return normalizeTheme(value).replace(/[^a-z0-9]+/g,' ').split(/\s+/).filter(word=>word.length>1&&!themeStopWords.has(word))}
const themeAlternatives={'saci halloween':[['saci'],['halloween']]};
function productMatchesTheme(product,theme){
 const normalized=normalizeTheme(theme),fields=[product.subject,product.title].map(normalizeTheme).filter(Boolean);
 if(fields.includes(normalized))return true;
 const wanted=themeWords(theme),alternatives=themeAlternatives[wanted.join(' ')];
 if(!wanted.length)return false;
 const available=new Set(fields.flatMap(themeWords));
 return alternatives?alternatives.some(group=>group.every(word=>available.has(word))):wanted.every(word=>available.has(word));
}
function hasThemeProducts(theme){return products.some(product=>productMatchesTheme(product,theme))}
function updateSubjects(){const select=$('#filter-subject'),value=select.value,suggested=seasonThemes(seasonalMonth,seasonalYear()).map(theme=>theme.name),subjects=[...new Set([...products.map(p=>p.subject),...suggested])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR'));select.innerHTML='<option value="">Todos os temas</option>'+subjects.map(s=>`<option value="${safe(s)}">${safe(s)}</option>`).join('');if(subjects.includes(value))select.value=value}
function renderSeasonal(){const title=$('#seasonal-title'),description=$('#seasonal-description'),toggle=$('#month-toggle'),grid=$('#seasonal-grid'),month=monthNames[seasonalMonth],events=seasonThemes(seasonalMonth,seasonalYear());title.textContent=products.length?'Temas do calendário escolar':`Ideias para trabalhar em ${month}`;description.textContent=products.length?`Atividades ligadas ao que costuma entrar no planejamento de ${month}.`:'';toggle.textContent=`Ver ${monthNames[(seasonalMonth+1)%12]}`;grid.innerHTML=events.map(event=>{const product=findThemeProduct(event.name),url=product?.previewUrls?.[0],media=url?`<button class="seasonal-preview-button" type="button" data-preview-open="${safe(product.id)}" aria-label="Abrir prévia de ${safe(product.title)}"><img src="${safe(url)}" alt="Página de ${safe(product.title)}" loading="lazy"></button>`:'',price=product?(Number(product.price)===0?'Grátis':money(product.price)):'',returnLabel=product?`<span class="seasonal-price">${price}</span>`:`<span class="coming-badge">Em breve</span><button class="notify-button" type="button" data-notify-theme="${safe(event.name)}">Avise-me</button>`;return `<article class="seasonal-card">${media}<h3>${safe(event.name)}</h3><time>${safe(event.date)}</time>${returnLabel}${product?`<a class="seasonal-link" href="#acervo" data-theme-link="${safe(event.name)}">Ver atividade</a>`:''}</article>`}).join('');grid.querySelectorAll('[data-theme-link]').forEach(link=>link.onclick=event=>{event.preventDefault();const theme=link.dataset.themeLink;$('#search').value='';if(![...$('#filter-subject').options].some(option=>option.value===theme))$('#filter-subject').add(new Option(theme,theme));$('#filter-subject').value=theme;render();$('#acervo').scrollIntoView({behavior:'smooth'})});grid.querySelectorAll('[data-notify-theme]').forEach(button=>button.onclick=()=>openThemeAlert(button.dataset.notifyTheme));grid.querySelectorAll('[data-preview-open]').forEach(button=>button.onclick=()=>openProductPreview(button.dataset.previewOpen))}
function openProductPreview(id){previewModalProduct=products.find(product=>product.id===id);if(!previewModalProduct)return;previewModalPages=Array.isArray(previewModalProduct.previewUrls)?previewModalProduct.previewUrls.slice(0,1):[];previewModalIndex=0;$('#preview-title').textContent=previewModalProduct.title;$('#preview-description').textContent=previewModalProduct.description||previewModalProduct.subject;$('#preview-level').textContent=previewModalProduct.level;$('#preview-page-count').textContent=`${previewModalProduct.pageCount||0} páginas`;$('#preview-includes').textContent=previewModalProduct.description||`${previewModalProduct.pageCount||'Atividades'} páginas em PDF.`;$('#preview-audience').textContent=[previewModalProduct.level,previewModalProduct.grade].filter(Boolean).join(' · ')||'Consulte a etapa indicada na descrição.';const related=products.filter(item=>item.id!==previewModalProduct.id&&item.subject===previewModalProduct.subject).slice(0,3);$('#preview-related').innerHTML=related.length?related.map(item=>`<li><button type="button" data-related-preview="${safe(item.id)}">${safe(item.title)}</button></li>`).join(''):'<li>Outros materiais aparecerão aqui quando forem publicados.</li>';$('#preview-related').querySelectorAll('[data-related-preview]').forEach(button=>button.onclick=()=>openProductPreview(button.dataset.relatedPreview));$('#preview-price').textContent=Number(previewModalProduct.price)===0?'Grátis':money(previewModalProduct.price);$('#preview-action').textContent=Number(previewModalProduct.price)===0?'Baixar grátis':'Adicionar ao carrinho';$('#preview-action').classList.toggle('button-buy',Number(previewModalProduct.price)>0);$('#preview-action').onclick=()=>{if(Number(previewModalProduct.price)===0){location.assign(`/api/products/${encodeURIComponent(previewModalProduct.id)}/download`);return}const id=previewModalProduct.id;$('#preview-dialog').close();addToCart(id);showCart()};$('#preview-dialog').showModal();showPreviewModalPage()}
function showPreviewModalPage(){const image=$('#preview-modal-image'),empty=$('#preview-modal-placeholder'),hasPages=previewModalPages.length>0;$('#preview-stage').classList.toggle('is-empty',!hasPages);image.hidden=!hasPages;empty.hidden=hasPages;if(hasPages){image.src=previewModalPages[previewModalIndex];image.alt=`Página ${previewModalIndex+1} da prévia de ${previewModalProduct.title}`}$('#preview-page-indicator').textContent=hasPages?`${previewModalIndex+1} / ${previewModalPages.length}`:'Prévia indisponível';$('#preview-page-indicator').hidden=!hasPages;$('#preview-previous').hidden=previewModalPages.length<2;$('#preview-next').hidden=previewModalPages.length<2}
function movePreviewPage(delta){if(previewModalPages.length<2)return;previewModalIndex=(previewModalIndex+delta+previewModalPages.length)%previewModalPages.length;showPreviewModalPage()}
$('#preview-previous').onclick=()=>movePreviewPage(-1);$('#preview-next').onclick=()=>movePreviewPage(1);$('#close-preview').onclick=()=>$('#preview-dialog').close();$('#preview-stage').addEventListener('touchstart',event=>{touchStartX=event.changedTouches[0].screenX},{passive:true});$('#preview-stage').addEventListener('touchend',event=>{if(touchStartX===null)return;const delta=event.changedTouches[0].screenX-touchStartX;if(Math.abs(delta)>40)movePreviewPage(delta<0?1:-1);touchStartX=null},{passive:true});
let catalogRefreshInFlight=false;
async function refreshCatalogIfChanged(){if(catalogRefreshInFlight)return;catalogRefreshInFlight=true;try{const latest=await api('/api/products');if(JSON.stringify(latest)!==JSON.stringify(products)){products=latest;updateSubjects();render();renderSeasonal()}}catch{}finally{catalogRefreshInFlight=false}}
window.addEventListener('focus',refreshCatalogIfChanged);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshCatalogIfChanged()});
setInterval(()=>{if(!document.hidden)refreshCatalogIfChanged()},30000);
observeFadeTargets(document.querySelectorAll('.section-heading,.about-copy,.creator-photo,.testimonial-list blockquote,.faq-list details'));
Promise.all([api('/api/products'),api('/api/config')]).then(([catalog,config])=>{products=catalog;stripeReady=config.stripeReady;currentUser=config.user;cart=cart.filter(id=>products.some(p=>p.id===id));saveCart();$('#account-link').textContent=currentUser?'Minha biblioteca':'Entrar';updateSubjects();render();renderSeasonal();const params=new URLSearchParams(location.search);if(params.get('material'))openProductPreview(params.get('material'));if(params.get('abrirCarrinho')==='1')showCart()}).catch(error=>{$('#empty-state-message').textContent='Não foi possível carregar os materiais. Atualize a página para tentar novamente.';console.error(error)});



const film = document.querySelector('#classroom-film');
const compactScreen = matchMedia('(max-width: 767px)');
const playFilmButton = document.querySelector('#film-play');
film.muted = true;
film.defaultMuted = true;
film.playsInline = true;

function startFilm() {
  if (document.hidden || !film.isConnected || !film.paused) return;
  film.play().catch(error => {
    if (error.name === 'NotAllowedError') playFilmButton.hidden = false;
  });
}
function setFilmPoster() {
  film.poster = '/assets/capa-' + (compactScreen.matches ? 'celular' : 'computador') + '.jpg';
}
setFilmPoster();
playFilmButton.addEventListener('click', startFilm);
film.addEventListener('playing', () => { playFilmButton.hidden = true; });
film.addEventListener('canplay', startFilm);
new IntersectionObserver(entries => {
  if (entries[0].isIntersecting) startFilm();
}).observe(film);
window.addEventListener('pageshow', startFilm);
document.addEventListener('visibilitychange', startFilm);
compactScreen.addEventListener('change', () => {
  setFilmPoster();
  film.load();
  startFilm();
});
startFilm();
if (new URLSearchParams(location.search).get('previa') === 'telefone') {
  const preview = document.createElement('iframe');
  preview.title = 'Prévia da página no telefone';
  preview.allow = 'autoplay';
  preview.src = '/#classroom-film';
  preview.style.cssText = 'display:block;width:min(390px,100%);height:min(844px,100dvh);margin:auto;border:0';
  document.body.replaceChildren(preview);
}