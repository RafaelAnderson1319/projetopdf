let reportData,tabIndex=0,requestId=0,page=1,ranking='sales',group='daily';
const viewNames=['Visão geral','Produtos','Pedidos','Clientes','Sugestões','Cupons e promoções'];
const dateText=t=>new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(t);
const empty=msg=>'<p>'+safe(msg)+'</p>';
const box=(title,body,wide=false)=>'<section class="panel '+(wide?'wide':'')+'"><h2>'+safe(title)+'</h2>'+body+'</section>';
function table(head,rows,none='Nenhum registro neste período.'){
 if(!rows.length)return empty(none);
 return '<div class="scroll"><table><thead><tr>'+head.map(x=>'<th>'+safe(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(cell=>'<td>'+cell+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function select(id,label,options){return '<label>'+safe(label)+'<select id="'+id+'">'+options.map(([v,t])=>'<option value="'+safe(v)+'">'+safe(t)+'</option>').join('')+'</select></label>'}
async function loadDashboard(){
 const id=++requestId,params=new URLSearchParams({period:$('#period').value,start:$('#start').value,end:$('#end').value});
 window.clearAdminChart();reportData=null;$('#content').replaceChildren();$('#tools').replaceChildren();$('#status').textContent='Carregando dados…';
 try{const data=await api('/api/admin/report?'+params);if(id!==requestId)return;reportData=data;page=1;$('#start').value=data.start;$('#end').value=data.end;
 $('#status').textContent=(data.missing?'Há itens sem preço histórico. A receita por PDF e categoria está incompleta. ':'')+data.start.split('-').reverse().join('/')+' a '+data.end.split('-').reverse().join('/')+' · Horário de São Paulo';setupView()}
 catch(err){if(id===requestId)$('#status').textContent=err.message}
}
function setupView(){
 $('#view-title').textContent=viewNames[tabIndex];
 document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-current',Number(b.dataset.tab)===tabIndex?'page':'false'));
 if(!reportData)return;
 const opts=$('#tools');opts.innerHTML='';
 if(tabIndex===1){
  const cats=storeCategories;
  opts.innerHTML='<label>Buscar produto<input id="search-product" type="search"></label>'+select('category','Categoria',[['','Todas'],...cats.map(c=>[c,c])])+select('sort','Ordenar por',[['title','Título'],['subject','Categoria'],['price','Preço'],['sales','Vendas'],['revenue','Receita'],['active','Status']])+select('direction','Ordem',[['asc','Crescente'],['desc','Decrescente']]);
 }
 if(tabIndex===2)opts.innerHTML='<label>E-mail ou código<input type="search" id="order-search"></label>'+select('order-status','Status',[['','Todos'],['pago','Pago'],['pendente','Pendente'],['cancelado','Cancelado']])+'<button id="csv">Exportar CSV</button>';
 opts.oninput=()=>{page=1;renderView()};renderView();
 if(tabIndex===2)$('#csv').onclick=exportCsv;
}
function filteredOrders(){const q=$('#order-search').value.trim().toLowerCase(),status=$('#order-status').value;return reportData.orders.filter(o=>(!status||o.status===status)&&[o.id,o.email].some(v=>String(v||'').toLowerCase().includes(q)))}
function ordersTable(orders){return table(['Código','E-mail','Data','Status','Total'],orders.map(o=>['<button data-order="'+safe(o.id)+'">'+safe(o.id.slice(0,8))+'</button>',safe(o.email),dateText(o.created),safe(o.status),money(o.total)]))}
async function renderCampaigns(node){
 node.textContent='Carregando cupons e promoções…';
 try{
  const [data,products]=await Promise.all([api('/api/admin/campaigns'),api('/api/admin/products')]);
  if(tabIndex!==5)return;
  const couponRows=data.coupons.map(c=>'<article class="campaign-row"><div><strong>'+safe(c.code)+'</strong><small>'+safe(c.kind==='fixed'?money(Math.round(c.amount*100))+' de desconto':c.amount+'% de desconto')+' · '+safe(c.expires||'Sem validade')+'</small></div><span>'+(c.limit&&c.used>=c.limit?'Esgotado':'Ativo')+'</span><button data-remove-campaign="coupon:'+safe(c.id)+'">Encerrar</button></article>').join('');
  const promotionRows=data.promotions.map(c=>{const product=c.productId&&products.find(x=>x.id===c.productId),name=c.category||product?.title;return name?'<article class="campaign-row"><div><strong>'+safe(name)+'</strong><small>'+(Number.isFinite(c.oldPrice)&&Number.isFinite(c.newPrice)?'<s>'+money(c.oldPrice)+'</s> → <b>'+money(c.newPrice)+'</b>':'Promoção antiga: '+c.amount+'% de desconto')+' · '+safe(c.expires||'Sem validade')+'</small></div><span>Ativa</span><button data-remove-campaign="promotion:'+safe(c.id)+'">Encerrar</button></article>':''}).join('');
  node.innerHTML='<div class="campaign-columns"><section class="panel"><h2>Novo cupom</h2><form id="coupon-create"><label>Código<input name="code" maxlength="24" pattern="[A-Za-z0-9_-]{3,24}" required placeholder="BEMVINDO10"></label><div class="form-row"><label>Tipo<select name="discountType"><option value="percent">Porcentagem</option><option value="fixed">Valor em reais</option></select></label><label>Desconto<input name="amount" type="number" min="1" step="0.01" value="10" required></label></div><div class="form-row"><label>Validade<input name="expires" type="date"></label><label>Limite de usos<input name="limit" type="number" min="1" placeholder="Sem limite"></label></div><button class="primary">Criar cupom</button><p role="status"></p></form></section><section class="panel"><h2>Nova promoção por categoria</h2><form id="promotion-create"><label>Categoria<select name="category" required>'+storeCategories.map(c=>'<option value="'+safe(c)+'">'+safe(c)+'</option>').join('')+'</select></label><div class="form-row"><label>Preço antigo (R$)<input name="oldPrice" type="number" min="0.01" max="100000" step="0.01" placeholder="Ex.: 12,90" required></label><label>Preço novo promocional (R$)<input name="newPrice" type="number" min="0.01" max="100000" step="0.01" placeholder="Ex.: 7,90" required></label></div><label>Validade<input name="expires" type="date"></label><p class="campaign-hint">O preço novo será aplicado a todos os produtos ativos desta categoria durante a promoção.</p><button class="primary">Ativar promoção</button><p role="status"></p></form></section></div><section class="panel campaign-list"><h2>Cupons cadastrados</h2>'+ (couponRows||'<p>Nenhum cupom cadastrado.</p>')+'</section><section class="panel campaign-list"><h2>Promoções por categoria</h2>'+(promotionRows||'<p>Nenhuma categoria em promoção.</p>')+'</section>';
  $('#coupon-create').onsubmit=ev=>saveCampaignForm(ev,'coupon');
  $('#promotion-create').onsubmit=ev=>saveCampaignForm(ev,'promotion');
  node.querySelectorAll('[data-remove-campaign]').forEach(b=>b.onclick=async()=>{const [kind,id]=b.dataset.removeCampaign.split(':');await api('/api/admin/campaigns/'+kind+'/'+id,{method:'DELETE'});renderCampaigns(node)});
 }catch(error){node.textContent=error.message}
}
async function saveCampaignForm(event,kind){
 event.preventDefault();const form=event.currentTarget,status=form.querySelector('[role=status]'),value=Object.fromEntries(new FormData(form));
 try{const payload=kind==='promotion'?{...value,kind,oldPrice:Math.round(Number(value.oldPrice)*100),newPrice:Math.round(Number(value.newPrice)*100)}:{...value,kind,amount:Number(value.amount),limit:Number(value.limit)||0};if(kind==='promotion'&&Number(value.newPrice)>=Number(value.oldPrice))throw new Error('O preço novo precisa ser menor que o preço antigo.');await api('/api/admin/campaigns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});renderCampaigns($('#content'))}
 catch(error){status.textContent=error.message}
}
async function renderInbox(node){
 node.textContent='Carregando sugestões…';
 try{
  const rows=await api('/api/admin/suggestions');
  if(tabIndex===4)node.innerHTML=box('Sugestões recebidas',rows.length?table(['Recebida em','Sugestão'],rows.map(r=>[safe(dateText(r.created_at)),safe(r.message)])):empty('Nenhuma sugestão recebida.'));
 }catch(error){if(tabIndex===4)node.textContent=error.message}
}
function renderView(){
 window.clearAdminChart();const d=reportData,node=$('#content');if(!d)return; if(tabIndex===4){renderInbox(node);return} if(tabIndex===5){renderCampaigns(node);return}
 if(tabIndex===0){
 const names=['Faturamento','Pedidos pagos','Ticket médio','PDFs vendidos','Clientes únicos','Pedidos pagos (%)'];
 const metrics=d.metrics.map((n,i)=>{
 const prev=d.previous[i],diff=n-prev,fmt=v=>i===0||i===2?money(v):i===5?v.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%':String(v);
 const change=prev?((diff/prev)*100).toLocaleString('pt-BR',{maximumFractionDigits:1,signDisplay:'exceptZero'})+'%':(n?'Sem base percentual':'0%');
 return '<div class="metric">'+names[i]+'<strong>'+fmt(n)+'</strong><span>'+change+' · anterior: '+fmt(prev)+'</span></div>'}).join('');
 const rank=[...d.rank].sort((a,b)=>b[ranking]-a[ranking]).slice(0,10);
 node.innerHTML='<div class="metrics">'+metrics+'</div><div class="panels">'+box('Faturamento',select('group','Agrupar',[['daily','Por dia'],['monthly','Por mês']])+(d[group].length?'<div id="chart" class="chart"></div>':empty('Nenhum pagamento confirmado neste período.')),true)+box('Top 10 PDFs',select('ranking','Classificar por',[['sales','Quantidade'],['revenue','Receita']])+table(['PDF','Quantidade','Receita'],rank.map(p=>[safe(p.title),p.sales,money(p.revenue)])))+box('Faturamento por categoria',table(['Categoria ou data comemorativa','Receita'],d.categories.map(([c,v])=>[safe(c),money(v)])))+box('Valor em pedidos pendentes','<strong>'+money(d.pending)+'</strong>')+box('PDFs sem vendas',table(['Título'],d.products.filter(p=>!p.sales).map(p=>[safe(p.title)])))+box('Últimos pedidos',ordersTable(d.orders.slice(0,5)),true)+'</div>';
 $('#ranking').value=ranking;$('#group').value=group;$('#ranking').onchange=e=>{ranking=e.target.value;renderView()};$('#group').onchange=e=>{group=e.target.value;renderView()};if($('#chart'))window.drawAdminChart($('#chart'),d[group]);
 }else if(tabIndex===1){
 const q=$('#search-product').value.toLowerCase(),c=$('#category').value,key=$('#sort').value,dir=$('#direction').value==='asc'?1:-1;
 const rows=d.products.filter(p=>p.title.toLowerCase().includes(q)&&(!c||storeCategory(p)===c)).sort((a,b)=>dir*(typeof a[key]==='string'?a[key].localeCompare(b[key],'pt-BR'):Number(a[key])-Number(b[key])));
 node.innerHTML=box('Catálogo',rows.length?'<div class="catalog-list">'+rows.map(p=>`<article class="catalog-row">
   <div class="catalog-identity">${p.coverUrl?`<img src="${safe(p.coverUrl)}" alt="" loading="lazy">`:'<span class="catalog-placeholder">PDF</span>'}
     <div><h3>${safe(p.title)}</h3><small>${safe(storeCategory(p))}</small></div></div>
   <div class="catalog-values"><strong>${money(p.price)}</strong><small>${p.sales} vendas · ${money(p.revenue)} em receita</small></div>
   <span class="catalog-state">${p.active?'Publicado':'Oculto'}</span>
   <div class="catalog-actions"><button data-edit="${safe(p.id)}">Editar</button><a target="_blank" rel="noopener" href="/api/admin/products/${encodeURIComponent(p.id)}/file">Abrir PDF</a>${p.active?`<button data-hide="${safe(p.id)}">Ocultar</button>`:`<span class="catalog-hidden-note">Este PDF está oculto na loja.</span>`}</div>
 </article>`).join('')+'</div>':empty('Nenhum produto encontrado.'));
 }else if(tabIndex===2){
 const orders=filteredOrders(),pages=Math.max(1,Math.ceil(orders.length/20));node.innerHTML=box('Pedidos do período',ordersTable(orders.slice((page-1)*20,page*20))+(orders.length?'<div class="controls"><button id="prev">Anterior</button> Página '+page+' de '+pages+' <button id="next">Próxima</button></div>':''));
 if($('#prev')){$('#prev').disabled=page===1;$('#next').disabled=page===pages;$('#prev').onclick=()=>{page--;renderView()};$('#next').onclick=()=>{page++;renderView()}}
 }else node.innerHTML=box('Clientes com compras pagas',table(['E-mail','Compras','Total gasto','Última compra'],d.clients.map(c=>[safe(c.email),c.count,money(c.total),dateText(c.last)])));
}
function exportCsv(){
 const cell=v=>'"'+String(v??'').replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const rows=[['Código','E-mail','Data','Status','Total (BRL)'],...filteredOrders().map(o=>[o.id,o.email,dateText(o.created),o.status,(o.total/100).toFixed(2).replace('.',',')])];
 const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='pedidos-'+reportData.start+'-'+reportData.end+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function detail(title,html){$('#detail-title').textContent=title;$('#detail-body').innerHTML=html;$('#detail').showModal()}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 try{
 if(b.hasAttribute('data-close'))return b.closest('dialog').close();
 if(b.dataset.tab!==undefined){tabIndex=Number(b.dataset.tab);page=1;document.querySelector('aside').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');setupView()}
 if(b.id==='new')$('#drawer').showModal();
 if(b.id==='menu')b.setAttribute('aria-expanded',String(document.querySelector('aside').classList.toggle('open')));
 if(b.dataset.order){const o=reportData.orders.find(o=>o.id===b.dataset.order);detail('Detalhes do pedido','<p>'+safe(o.id)+'</p><p>'+safe(o.email)+' · '+dateText(o.created)+'</p><p>'+safe(o.status)+' · '+money(o.total)+'</p>'+table(['PDF','Preço no pedido'],o.items.map(i=>[safe(i.title),Number.isSafeInteger(i.price)?money(i.price):'Preço não registrado'])))}
 if(b.dataset.hide){const product=reportData.products.find(item=>item.id===b.dataset.hide);if(!product)return;const dialog=$('#confirm-hide');$('#confirm-hide-title').textContent='Ocultar PDF da loja?';$('#confirm-hide-message').textContent=`“${product.title}” deixará de aparecer no catálogo. Compras anteriores continuarão disponíveis na biblioteca dos clientes.`;dialog.dataset.productId=product.id;dialog.showModal()}
 if(b.dataset.edit){const p=reportData.products.find(p=>p.id===b.dataset.edit);detail('Editar produto','<form id="edit-form"><label>Título<input name="title" maxlength="100" required value="'+safe(p.title)+'"></label><label>Categoria<select name="subject">'+storeCategories.map(c=>'<option'+(storeCategory(p)===c?' selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Preço (R$)<input name="price" type="number" min="0" max="100000" step="0.01" required value="'+p.price/100+'"></label><label>Imagem de capa (opcional)<input name="cover" type="file" accept="image/jpeg,image/png,image/webp"></label><button class="primary">Salvar</button><p role="status"></p></form>');
 $('#edit-form').onsubmit=async ev=>{ev.preventDefault();const form=ev.target,v=Object.fromEntries(new FormData(form));try{const cover=await prepareCover(form.elements.cover.files[0]);delete v.cover;await api('/api/admin/products/'+p.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...v,price:Math.round(Number(v.price)*100)})});if(cover)await uploadCover(p.id,cover);$('#detail').close();await loadDashboard()}catch(err){form.querySelector('p').textContent=err.message}}}
 }catch(err){$('#status').textContent=err.message}
});
$('#confirm-hide-cancel').onclick=()=>$('#confirm-hide').close();
$('#confirm-hide-accept').onclick=async()=>{const dialog=$('#confirm-hide'),button=$('#confirm-hide-accept'),id=dialog.dataset.productId;if(!id)return;button.disabled=true;button.textContent='Ocultando…';try{await api('/api/admin/products/'+id,{method:'DELETE'});dialog.close();await loadDashboard()}catch(err){$('#confirm-hide-message').textContent=err.message}finally{button.disabled=false;button.textContent='Ocultar PDF'}};
document.addEventListener('DOMContentLoaded',()=>{
 $('#period').onchange=()=>{$('#dates').hidden=$('#period').value!=='custom';if($('#dates').hidden)loadDashboard()};
 $('#dates').onsubmit=e=>{e.preventDefault();loadDashboard()};
});
