import React from 'react';
import {createRoot} from 'react-dom/client';
import {ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,CartesianGrid} from 'recharts';
let root;
window.clearAdminChart=()=>{root?.unmount();root=null};
window.drawAdminChart=(el,rows)=>{
 const data=rows.map(([date,cents])=>({data:date.split('-').reverse().join('/'),valor:cents/100}));
 root=createRoot(el);
 root.render(<ResponsiveContainer width="100%" height={280}><BarChart data={data}><CartesianGrid vertical={false} stroke="#FFC4A3"/><XAxis dataKey="data" minTickGap={24}/><YAxis width={75} tickFormatter={n=>'R$ '+n.toLocaleString('pt-BR')}/><Tooltip formatter={n=>[n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}),'Faturamento']}/><Bar dataKey="valor" fill="#651424" maxBarSize={48}/></BarChart></ResponsiveContainer>);
};
