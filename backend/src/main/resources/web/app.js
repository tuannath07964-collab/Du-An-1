export const $ = id => document.getElementById(id);
export const labels = {free:'Còn bàn',pending:'Chờ xác nhận',confirmed:'Đã xác nhận'};
export function notice(message) { $('notice').textContent = message; }
export async function api(path, options={}) {
  const res = await fetch('/api/'+path, {...options,cache:'no-store',headers:{'X-AnYen-Request':'1',...options.headers}});
  const data = await res.json();
  if (!res.ok) {const e=new Error(data.error || 'Chưa hoàn tất yêu cầu.'); e.status=res.status; throw e;}
  return data;
}
export function card(row) {
  const article=document.createElement('article'), title=document.createElement('strong'), info=document.createElement('p'), status=document.createElement('span');
  title.textContent=row.name+' · Bàn '+row.table;
  info.textContent=row.arrival.replace('T',' lúc ')+' · '+row.guests+' khách · '+row.phone;
  status.className='badge '+row.status;status.textContent=labels[row.status];
  article.append(title,info,status); return article;
}
