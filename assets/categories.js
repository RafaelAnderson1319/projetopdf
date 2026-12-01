const storeCategories=['Atividades','Painéis','Calendários'];
function storeCategory(product){
 if(storeCategories.includes(product.subject)) return product.subject;
 const label=(product.subject+' '+product.title).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 if(/\bcalendarios?\b/.test(label))return 'Calendários';
 if(/\b(painel|paineis)\b/.test(label))return 'Painéis';
 return 'Atividades';
}
