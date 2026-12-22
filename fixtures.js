const zone='Europe/Madrid';
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
const priorities=(process.env.MATCH_LEAGUES || '140,2,1,9,3,143,141,39,135,78,61,848,94,88,128,71,262,253').split(',').map(Number);
function select(rows,now){
  const rank=x=>{const i=priorities.indexOf(x.league.id);return i<0?999:i};
  const item=rows.filter(x=>x?.fixture?.status?.short==='NS' && x.fixture.timestamp*1000>now &&
    x.teams?.home?.name && x.teams?.away?.name && x.league?.name)
    .sort((a,b)=>rank(a)-rank(b)||a.fixture.timestamp-b.fixture.timestamp)[0];
  if(!item)return null;
  const {fixture,league,teams}=item;
  return {id:fixture.id,start:fixture.timestamp*1000,league:league.name,home:teams.home.name,away:teams.away.name};
}
const cache=new Map();
async function fixtures(date,key){
  const old=cache.get(date);
  if(old && old.until>Date.now()) return old.promise;
  if(cache.size>3) cache.delete(cache.keys().next().value);
  const entry={until:Date.now()+1800000};
  entry.promise=(async()=>{
    const url=new URL('https://v3.football.api-sports.io/fixtures');
    url.search=new URLSearchParams({date,timezone:zone,status:'NS'});
    const res=await fetch(url,{headers:{'x-apisports-key':key},redirect:'error',signal:AbortSignal.timeout(4500)});
    if(!res.ok)throw Error('HTTP '+res.status);
    const data=await res.json();
    if(Object.keys(data.errors||{}).length || !Array.isArray(data.response))throw Error('API error');
    return data.response;
  })().catch(err=>{
    console.warn('Fixture list unavailable',date,err.message);
    return null;
  });
  cache.set(date,entry);
  return entry.promise;
}
async function matchday(){
  const key=(process.env.API_SPORTS_KEY||process.env.API_FOOTBALL_KEY||'').trim();
  if(!key)return null;
  const today=day.format(Date.now());
  const tomorrow=new Date(Date.parse(today+'T12:00:00Z')+86400000).toISOString().slice(0,10);
  for(const date of [today,tomorrow]){
    const rows=await fixtures(date,key);
    if(!rows)return null;
    const match=select(rows,Date.now());
    if(match)return match;
  }
  return null;
}
module.exports={matchday,select};
