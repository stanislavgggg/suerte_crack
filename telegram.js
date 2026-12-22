const {parse}=require('parse5');
const channel=(process.env.TELEGRAM_CHANNEL||'suerteguru').trim().replace(/^@/,'').toLowerCase();
const valid=/^[a-z][a-z0-9_]{3,31}$/.test(channel);
const attr=(n,k)=>n.attrs?.find(a=>a.name===k)?.value||'';
const has=(n,k)=>attr(n,'class').split(/\s+/).includes(k);
function* walk(n){
  yield n;
  for(const child of n.childNodes||[])yield*walk(child);
}
function plain(n){
  if(n.nodeName==='#text')return n.value;
  if(n.tagName==='br')return ' ';
  if(n.tagName==='img')return attr(n,'alt');
  if(['style','script'].includes(n.tagName)||has(n,'tgme_widget_message_reply')||has(n,'tg-spoiler'))return '';
  return (n.childNodes||[]).map(plain).join('');
}
function extract(html){
  const found=[];
  for(const n of walk(parse(html))){
    const parts=attr(n,'data-post').split('/');
    if(parts.length!==2||parts[0].toLowerCase()!==channel||!/^\d+$/.test(parts[1]))continue;
    const nodes=[...walk(n)];
    const body=nodes.find(x=>has(x,'tgme_widget_message_text')&&!has(x,'tgme_widget_message_reply'));
    const time=nodes.find(x=>x.tagName==='time'&&attr(x,'datetime'));
    const date=Date.parse(attr(time||{},'datetime'));
    const text=body?plain(body).replace(/https?:\/\/\S+/gi,' ').replace(/\s+/g,' ').trim():'';
    found.push({id:Number(parts[1]),date:Number.isFinite(date)?date:null,text:[...text].slice(0,600).join('')});
  }
  return found;
}
function classify(text){
 const s=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const groups=[/\b(slots?|tragaperras|tragamonedas|wilds?|scatter|rodillos?|tiradas?|volatilidad|rtp)\b/,/\b(bonos?|bonus|bonificaciones?|rollover|requisito de apuesta|giros gratis|tiradas gratis|promociones?|free ?spins?|wagering)\b/,/\b(resenas?|reviews?|comparativas?|comparamos|comparacion|analisis|analizamos|opiniones?|versus|vs)\b/];
 for(const part of [(s.match(/#\w+/g)||[]).join(' '),s]){
   for(const i of [2,1,0])if(groups[i].test(part))return i;
 }
 return -1;
}
function summarize(rows){
 const sorted=[...new Map(rows.map(p=>[p.id,p])).values()].filter(p=>p.text.length>=5).sort((a,b)=>b.id-a.id);
 const map=p=>p?{...p,url:'https://t.me/'+channel+'/'+p.id}:null;
 return {latest:sorted.slice(0,3).map(map),topics:[0,1,2].map(i=>map(sorted.find(p=>classify(p.text)===i)))};
}
async function read(){
 if(!valid)throw Error('Invalid TELEGRAM_CHANNEL');
 const rows=[];
 let before=0;
 for(let page=0;page<3;page++){
  try{
   const url='https://t.me/s/'+channel+(before?'?before='+before:'');
   const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(4200),headers:{'User-Agent':'SuerteGuruLanding/1.0'}});
   if(!res.ok)throw Error('HTTP '+res.status);
   const posts=extract(await res.text());
   if(!posts.length)throw Error('Public feed unavailable');
   rows.push(...posts);
   const min=Math.min(...posts.map(p=>p.id));
   if(min<=1||min===before||summarize(rows).topics.every(Boolean))break;
   before=min;
  }catch(e){if(!rows.length)throw e;break}
 }
 const result=summarize(rows);
 if(!result.latest.length)throw Error('No text posts');
 return {...result,updatedAt:Date.now(),status:'ok'};
}
let cache=null,next=0,pending=null;
function getFeed(){
 if(Date.now()<next)return Promise.resolve(cache);
 if(!pending)pending=read().then(result=>{
   next=Date.now()+300000;
   return cache=result;
 }).catch(e=>{
   console.warn('Telegram feed:',e.message);
   next=Date.now()+60000;
   return cache=cache?.updatedAt && Date.now()-cache.updatedAt<3600000 ?
     {...cache,status:'cached'} : {status:'unavailable',latest:[],topics:[null,null,null]};
 }).finally(()=>{pending=null});
 return pending;
}
module.exports={getFeed,extract,summarize};
