const assert=require("node:assert/strict");
const {extract,summarize,getFeed}=require('./telegram');
function fixture(id,text,channel='suerteguru'){
 return '<div class="tgme_widget_message" data-post="'+channel+'/'+id+'"><div class="tgme_widget_message_text js-message_text" dir="auto">'+text+'</div><time datetime="2026-12-20T14:00:00+00:00"></time></div>'
}
const html=fixture(101,'#Slot <strong>Wild</strong> &amp; más')+fixture(102,'<a>#Reseña</a> de una slot')+fixture(103,'#Bonos '+ 'texto '.repeat(60))+fixture(104,'Otra encuesta')+fixture(105,'')+fixture(106,'Otra cuenta','other');
const posts=summarize(extract(html));
assert.deepEqual(posts.latest.map(p=>p.id),[104,103,102]);
assert.deepEqual(posts.topics.map(p=>p.id),[101,103,102]);
assert.equal(posts.topics[0].text,'#Slot Wild & más');
assert.equal(posts.topics[1].url,'https://t.me/suerteguru/103');
assert.deepEqual(summarize([]).topics,[null,null,null]);
let count=0,time=Date.now();
Date.now=()=>time;
global.fetch=async()=>{count++;if(count>2)throw Error('offline test');return {ok:true,text:async()=>count===1?html:html+fixture(107,'#Bonos actualizado')}};
(async()=>{
 await Promise.all([getFeed(),getFeed()]);
 assert.equal(count,1);
 if(process.argv.includes('--serve'))return require('./server');
 time+=301000;assert.equal((await getFeed()).topics[1].id,107);
 time+=301000;assert.equal((await getFeed()).status,'cached');
 time+=3600001;assert.equal((await getFeed()).status,'unavailable');
 console.log('Passed');
})();
