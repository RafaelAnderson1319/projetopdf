const $=selector=>document.querySelector(selector);
const money=value=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value/100);
const safe=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url,options={}){const response=await fetch(url,options),data=await response.json();if(!response.ok)throw new Error(data.error||'Erro no servidor');return data}
const googleAdminLogin=$('#google-admin-login');
googleAdminLogin?.addEventListener('click',event=>{
 if(googleAdminLogin.getAttribute('aria-disabled')==='true'){event.preventDefault();return}
 googleAdminLogin.setAttribute('aria-disabled','true');googleAdminLogin.tabIndex=-1;googleAdminLogin.classList.add('is-loading');
 googleAdminLogin.querySelector('.google-login-label').textContent='Conectando...';
 googleAdminLogin.querySelector('.google-login-spinner').hidden=false;
});
async function session(){const state=await api('/api/admin/session');$('#login-panel').hidden=state.authenticated;$('#dashboard').hidden=!state.authenticated;$('#logout').hidden=!state.authenticated;$('#local-login').hidden=false;$('#google-admin-login').hidden=false;$('.login-divider').hidden=false;if(state.authenticated)await loadDashboard();else if(state.signedIn){$('#login-status').textContent='Esta conta não tem permissão para administrar a loja. Saia para usar outra conta.';$('#logout').hidden=false}}
$('#logout').onclick=async()=>{await api('/api/admin/logout',{method:'POST'});await session()};
function titleFromFilename(name){return String(name).replace(/\.pdf$/i,'').replace(/\s*[–—-]\s*\d{1,2}\s+[A-Za-zÀ-ÿ]+\s+\d{4}.*$/,'').replace(/[_]+/g,' ').trim().slice(0,100)}
const fileInput=$('#product-file');fileInput.onchange=()=>{const file=fileInput.files[0];$('#selected-file').textContent=file?.name||'Escolher PDF';if(file)$('#product-form [name="title"]').value=titleFromFilename(file.name)};
let driveTitleTimer,driveTitleRequest=0;
$('#drive-link').addEventListener('input',()=>{
 clearTimeout(driveTitleTimer);const request=++driveTitleRequest,link=$('#drive-link').value.trim();
 driveTitleTimer=setTimeout(async()=>{
  let id;try{const url=new URL(link);if(url.protocol!=='https:'||url.hostname!=='drive.google.com')return;id=url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{20,100})(?:\/|$)/)?.[1]||url.searchParams.get('id');if(!/^[A-Za-z0-9_-]{20,100}$/.test(id||''))return;}catch{return}
  const title=$('#product-form [name="title"]'),before=title.value,status=$('#upload-status');status.textContent='Buscando título do PDF no Drive...';
  try{const data=await api('/api/admin/drive-title',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({driveId:id})});if(request!==driveTitleRequest)return;if(title.value===before)title.value=titleFromFilename(data.title);status.textContent='';}catch(error){if(request===driveTitleRequest)status.textContent=error.message;}
 },400);
});
$('#product-form').onsubmit=async e=>{
 e.preventDefault();const form=e.currentTarget,file=fileInput.files[0],status=$('#upload-status'),button=$('#publish-button'),link=$('#drive-link').value.trim();
 let driveId;
 if(link){try{const url=new URL(link);if(url.protocol!=='https:'||url.hostname!=='drive.google.com')throw Error();driveId=url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{20,100})(?:\/|$)/)?.[1]||url.searchParams.get('id');if(!/^[A-Za-z0-9_-]{20,100}$/.test(driveId||''))throw Error();}catch{status.textContent='Informe o link de um PDF do Google Drive.';return}}
 else if(!file||file.size>4*1024*1024||!(file.type==='application/pdf'||/\.pdf$/i.test(file.name))){status.textContent='Escolha um PDF de até 4 MB ou use o link do Drive para arquivos de até 30 MB.';return}
 const data=new FormData(form),meta={title:String(data.get('title')).trim(),price:Number(data.get('price')),level:data.get('level'),subject:String(data.get('subject')||data.get('title')).trim(),grade:String(data.get('grade')).trim(),description:String(data.get('description')).trim(),driveId};
 button.disabled=true;status.textContent='Importando arquivo, gerando prévias e configurando o pagamento...';
 try{const cover=await prepareCover(form.elements.cover.files[0]);const published=await api(driveId?'/api/admin/products/import':'/api/admin/products',{method:'POST',headers:driveId?{'Content-Type':'application/json'}:{'Content-Type':'application/pdf','X-Product-Meta':encodeURIComponent(JSON.stringify(meta))},body:driveId?JSON.stringify(meta):file});form.reset();if(cover){try{await uploadCover(published.id,cover)}catch{throw Error('PDF publicado. Para tentar a capa novamente, abra Produtos → Editar.')}}$('#selected-file').textContent='Escolher PDF';status.style.color='#138462';status.textContent='Produto publicado com prévias e preço configurado!';await session()}catch(error){status.style.color='#ad4b43';status.textContent=error.message}finally{button.disabled=false}
};
async function initializeDashboard(){
  const hash=new URLSearchParams(location.hash.slice(1));
  const token=hash.get('access_token'),failure=hash.get('error_description')||hash.get('error');
  if(token||failure)history.replaceState(null,'',location.pathname);
  if(failure)throw new Error(failure.replaceAll('+',' '));
  if(token){const state=await api('/api/admin/session');await api(state.localLogin?'/api/admin/google':'/api/account/google',{method:'POST',headers:{Authorization:'Bearer '+token}})}
  await session();
}
initializeDashboard().catch(error=>{$('#login-status').textContent=error.message});


$('#local-login').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=form.querySelector('button[type="submit"]'),label=button.querySelector('span'),spinner=button.querySelector('.admin-form-spinner');$('#login-status').textContent='';button.disabled=true;label.textContent='Verificando...';spinner.hidden=false;try{const state=await api('/api/admin/session'),endpoint=state.localLogin?'/api/admin/login':'/api/account/login';await api(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.email.value,password:form.password.value})});form.reset();await session()}catch(err){$('#login-status').textContent=err.message}finally{button.disabled=false;label.textContent='Entrar no painel';spinner.hidden=true}};

async function prepareCover(file){
  if(!file)return null;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Escolha uma imagem JPG, PNG ou WebP.');
  const image=await createImageBitmap(file);
  const scale=Math.min(1,1200/Math.max(image.width,image.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(image.width*scale));
  canvas.height=Math.max(1,Math.round(image.height*scale));
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.85));
  if(!blob||blob.type!=='image/webp')throw Error('Não foi possível preparar a capa.');
  return blob;
}
function uploadCover(id,cover){
  return api('/api/admin/products/'+encodeURIComponent(id)+'/cover',{method:'PUT',headers:{'Content-Type':'image/webp'},body:cover});
}
