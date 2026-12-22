const assert=require("node:assert/strict");
const {matchday,select}=require('./fixtures');
const now=Date.now();
function game(id,seconds,status='NS'){
 return {fixture:{id,status:{short:status},timestamp:Math.floor(now/1000)+seconds},league:{name:'La Liga',id},teams:{home:{name:'Real Madrid'},away:{name:'Athletic Club'}}}
}
const games=[game(140,-60),game(140,650,'PST'),game(39,1800),game(140,4000)];
assert.equal(select(games,now).id,140);
assert.equal(select(games,now+2000000).id,140);
assert.equal(select(games,now+5000000),null);
let calls=0;
process.env.API_SPORTS_KEY="offline-test";
global.fetch=async (url,options)=>{
 assert.equal(options.headers['x-apisports-key'],'offline-test');
 assert.equal(url.searchParams.get('timezone'),'Europe/Madrid');
 const response=++calls===1?[]:games;
 return {ok:true,json:async()=>({response,errors:[]})};
};
Promise.all([matchday(),matchday()]).then(([a,b])=>{
 assert.deepEqual(a,b);assert.equal(calls,2);assert.equal(a.home,'Real Madrid');
 console.log('Selection, tomorrow fallback and cache OK');
 if(process.argv.includes('--serve'))require('./server');
});
