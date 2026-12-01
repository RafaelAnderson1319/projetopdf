const zone='America/Sao_Paulo';
const dateFmt=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const day=t=>dateFmt.format(t);
const shift=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+86400000*n).toISOString().slice(0,10);
function report(catalog,orders,params){
 const today=day(Date.now()),mode=params.get('period')||'30';
 let end=today,start;
 switch(mode){
 case 'today':start=today;break;
 case '7':case '30':start=shift(today,1-Number(mode));break;
 case 'month':start=today.slice(0,7)+'-01';break;
 case 'year':start=today.slice(0,4)+'-01-01';break;
 case 'custom':start=params.get('start');end=params.get('end');break;
 default:throw Error('Período inválido.');
 }
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&shift(d,0)===d;
 if(!valid(start)||!valid(end)||start>end)throw Error('Confira as datas do período.');
 const days=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
 function summary(a,b){
  const inside=t=>t&&day(t)>=a&&day(t)<=b;
  const placed=orders.filter(o=>inside(o.created));
  const paid=orders.filter(o=>o.status==='pago'&&inside(o.paidAt||o.created));
  const revenue=paid.reduce((sum,o)=>sum+o.total,0);
  return {placed,paid,metrics:[revenue,paid.length,paid.length?revenue/paid.length:0,paid.reduce((n,o)=>n+o.items.length,0),new Set(paid.map(o=>o.userId||o.email).filter(Boolean)).size,placed.length?100*placed.filter(o=>o.status==='pago').length/placed.length:0]};
 }
 const now=summary(start,end),previous=summary(shift(start,-days),shift(start,-1));
 const products=catalog.map(p=>({id:p.id,coverUrl:p.coverUrl||p.previewUrls?.[0]||null,title:p.title,subject:p.subject||'',price:p.price,active:p.active!==false,sales:0,revenue:0}));
 const byId=new Map(products.map(p=>[p.id,p])),clients=new Map(),categories=new Map(),series=new Map();
 let missing=false;
 for(const o of now.paid){
  const t=o.paidAt||o.created,k=day(t);
  series.set(k,(series.get(k)||0)+o.total);
  const key=o.email||o.userId;
  if(key){const c=clients.get(key)||{email:o.email,count:0,total:0,last:0};c.count++;c.total+=o.total;c.last=Math.max(c.last,t);clients.set(key,c)}
  for(const item of o.items){
   let p=byId.get(item.id);
   if(!p){p={id:item.id,title:item.title,subject:'',sales:0,revenue:0};byId.set(item.id,p)}
   p.sales++;
   if(!Number.isSafeInteger(item.price)){missing=true;continue}
   p.revenue+=item.price;
   const category=p.subject||'Sem categoria';categories.set(category,(categories.get(category)||0)+item.price);
  }
 }
 const placed=now.placed.slice().sort((a,b)=>b.created-a.created).map(({id,email,status,total,created,items})=>({id,email,status,total,created,items:items.map(({title,price})=>({title,price}))}));
 const monthSeries=new Map();for(const [date,value] of series){const month=date.slice(0,7);monthSeries.set(month,(monthSeries.get(month)||0)+value)}
 return {start,end,metrics:now.metrics,previous:previous.metrics,products,orders:placed,clients:[...clients.values()].sort((a,b)=>b.last-a.last),categories:[...categories].sort((a,b)=>b[1]-a[1]),daily:[...series].sort(),monthly:[...monthSeries].sort(),rank:[...byId.values()].filter(p=>p.sales),pending:placed.filter(o=>o.status==='pendente').reduce((n,o)=>n+o.total,0),missing};
}
module.exports=report;
