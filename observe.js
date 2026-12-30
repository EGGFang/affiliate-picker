// Extend only the in-tab item list for page turns requested by this extension.
// Neither the outgoing requests nor Shopee's other responses are changed.
(() => {
  'use strict';
  const onList=()=>/^\/offer\/product_offer\/?$/.test(location.pathname);
  if(!onList())return;
  const list='/api/v3/offer/product/list',batch='/api/v3/offer/batch_product_links';
  const notify=data=>document.dispatchEvent(new CustomEvent('sp-picker-v1',{detail:JSON.stringify(data)}));
  let pending=null,sequence=0,latest=0,group=0,signature='',nextOffset=0,items=new Map();
  document.addEventListener('sp-native-turn',e=>{
    pending=typeof e.detail==='number' && e.detail>0 ? {offset:e.detail,expires:Date.now()+5500} : null;
  });
  const idOf=x=>String(x?.item_id||x?.batch_item_for_item_card_full?.itemid||'');
  function describe(url){
    try{
      const u=new URL(url,location.href);
      if(!onList()||u.origin!==location.origin)return;
      if(u.pathname===batch)return {batch:true};
      if(u.pathname!==list)return;
      const keyword=(u.searchParams.get('keyword')??u.searchParams.get('search_keyword')??
        document.querySelector('input[placeholder="輸入關鍵字搜尋"]')?.value??'').trim();
      const offset=Number(u.searchParams.get('page_offset')||0);
      const sig=JSON.stringify([keyword,...['list_type','sort_type','category_id','cat_id','shop_type','page_limit'].map(k=>u.searchParams.get(k))]);
      const merge=!!(pending&&pending.expires>Date.now()&&pending.offset===offset&&
        offset===nextOffset&&sig===signature&&items.size);
      pending=null;
      latest=++sequence;
      return {offset,sig,keyword,merge,seq:latest};
    }catch{}
  }
  function handle(meta,body){
    if(!onList())return;
    const data=body?.data;
    if(meta.batch){
      if(typeof data?.result==='string')notify({type:'csv',url:data.result});
      else notify({type:'batch-error',code:body?.code,msg:String(body?.msg||body?.message||body?.error_msg||'').slice(0,200)});
      return;
    }
    if(meta.seq!==latest)return;
    if(!Array.isArray(data?.list)||(body.code!=null&&Number(body.code)!==0)){
      notify({type:'list-error'});return;
    }
    const offset=Number(data.page_offset??meta.offset),limit=Number(data.page_limit)||20;
    if(offset!==meta.offset||!Number.isSafeInteger(limit)||limit<1){notify({type:'list-error'});return;}
    if(!meta.merge){items=new Map();signature=meta.sig;group++;}
    const raw=data.list,rows=[];
    for(const x of raw){
      const id=idOf(x);
      if(!/^\d+$/.test(id)||items.has(id))continue;
      items.set(id,x);
      const i=x.batch_item_for_item_card_full||{};
      rows.push({id,shopid:String(i.shopid??i.shop_id??x.shop_id??''),name:i.name,shop:i.shop_name,image:i.image,price:i.price??i.price_min,
        sold:i.sold,total:i.historical_sold,product:x.product_link,rate:x.default_commission_rate});
    }
    nextOffset=offset+limit;
    const count=Number(data.total_count);
    notify({type:'list',rows,keyword:meta.keyword,limit,offset,group,merge:meta.merge,
      totalCount:Number.isSafeInteger(count)&&count>0?count:0,rawCount:raw.length,size:items.size});
    // Leave offset, page size, total, trace and all native card fields intact.
    if(meta.merge)return {...body,data:{...data,list:Array.from(items.values())}};
  }
  // ---- Batch links beyond Shopee's 100-per-batch limit ----
  // When a batch is requested through Shopee's own UI, remember how that request
  // looked (address, headers except cookies, body shape). The panel can then ask
  // for more batches in exactly the same form. Kept in this page's memory only.
  let template=null,replaying=false;
  const plainHeaders=h=>{
    const o={};
    if(!h)return o;
    if(typeof h.forEach==='function'&&!Array.isArray(h))h.forEach((v,k)=>{o[k]=v;});
    else if(Array.isArray(h))h.forEach(([k,v])=>{o[k]=v;});
    else Object.assign(o,h);
    for(const k of Object.keys(o))if(/^(cookie|content-length|host)$/i.test(k))delete o[k];
    return o;
  };
  function learn(url,method,headers,body){
    if(replaying||typeof body!=='string'||body.length>200000)return;
    let parsed;try{parsed=JSON.parse(body);}catch{return;}
    template={url:new URL(url,location.href).href,method:String(method||'POST').toUpperCase(),headers:plainHeaders(headers),body};
    notify({type:'batch-template',keys:Object.keys(parsed||{}).slice(0,20)});
  }
  const ITEM=/item_?id|itemid/i,SHOP=/shop_?id|shopid/i;
  // Put the wanted products into the remembered body. Finds the list of product
  // ids (plain ids, or objects with an item id) and rebuilds it for these items.
  function fillIds(obj,items){
    let best=null;
    const consider=c=>{const score=(ITEM.test(String(c.key))?1000:0)+c.list.length;if(!best||score>best.score)best={...c,score};};
    (function walk(o,parent,key){
      if(Array.isArray(o)){
        if(o.length&&o.every(v=>(typeof v==='number'||typeof v==='string')&&/^\d+$/.test(String(v))))consider({parent,key,list:o,kind:'id'});
        else if(o.length&&o.every(v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).some(k=>ITEM.test(k))))consider({parent,key,list:o,kind:'obj'});
        o.forEach((v,i)=>walk(v,o,i));return;
      }
      if(o&&typeof o==='object')for(const k of Object.keys(o))walk(o[k],o,k);
    })(obj,null,null);
    if(!best||best.parent==null)return false;
    const same=(sample,v)=>typeof sample==='number'?Number(v):String(v);
    const sample=best.list[0];
    best.parent[best.key]=items.map(it=>{
      if(best.kind==='id')return same(sample,it.id);
      const o=JSON.parse(JSON.stringify(sample));
      for(const k of Object.keys(o)){
        if(ITEM.test(k))o[k]=same(sample[k],it.id);
        else if(SHOP.test(k)&&it.shopid)o[k]=same(sample[k],it.shopid);
      }
      return o;
    });
    return true;
  }
  function fillSubs(obj,sub){
    (function walk(o){
      if(!o||typeof o!=='object')return;
      for(const k of Object.keys(o)){
        const v=o[k];
        if(/sub/i.test(k)&&Array.isArray(v)&&v.every(x=>typeof x==='string'))o[k]=sub.slice(0,v.length||5);
        else if(/^sub_?id_?([1-5])$/i.test(k)&&typeof v==='string')o[k]=sub[Number(k.match(/([1-5])$/)[1])-1]||'';
        else walk(v);
      }
    })(obj);
  }
  document.addEventListener('sp-batch-replay',async e=>{
    let msg;try{msg=JSON.parse(e.detail);}catch{return;}
    const reply=r=>notify({type:'batch-replay',seq:msg.seq,...r});
    if(!template)return reply({error:'no-template'});
    let body;try{body=JSON.parse(template.body);}catch{return reply({error:'bad-template'});}
    if(!Array.isArray(msg.items)||!msg.items.length||msg.items.length>100)return reply({error:'bad-items'});
    if(!fillIds(body,msg.items))return reply({error:'unknown-shape',keys:Object.keys(body||{}).slice(0,20)});
    if(Array.isArray(msg.sub))fillSubs(body,msg.sub);
    replaying=true;
    try{
      const res=await window.fetch(template.url,{method:template.method,headers:template.headers,body:JSON.stringify(body),credentials:'include'});
      let j=null;try{j=await res.clone().json();}catch{}
      const ok=res.ok&&(!j||j.code==null||Number(j.code)===0);
      reply({ok,status:res.status,code:j&&j.code,msg:j&&(j.msg||j.message||j.error_msg)});
    }catch(err){reply({error:String(err&&err.message||err)});}
    finally{replaying=false;}
  });

  const originalFetch=window.fetch;
  if(originalFetch)window.fetch=function(input,...rest){
    const meta=describe(input?.url||input);
    if(meta&&meta.batch){
      const init=rest[0]||{};
      if(typeof init.body==='string')learn(input?.url||input,init.method,init.headers,init.body);
      else if(input instanceof Request)input.clone().text().then(b=>learn(input.url,input.method,input.headers,b)).catch(()=>{});
    }
    const promise=Reflect.apply(originalFetch,this,[input,...rest]);
    if(!meta)return promise;
    return promise.then(async response=>{
      try{
        const parsed=await response.clone().json();
        const merged=handle(meta,parsed);
        if(merged){
          Object.defineProperties(response,{
            json:{configurable:true,value:async()=>merged},
            text:{configurable:true,value:async()=>JSON.stringify(merged)}
          });
        }
      }catch{if(!meta.batch)notify({type:'list-error'});}
      return response;
    });
  };
  const proto=XMLHttpRequest.prototype,open=proto.open,send=proto.send,setHeader=proto.setRequestHeader;
  const active=new WeakMap(),pendingBatch=new WeakMap();
  proto.setRequestHeader=function(k,v){const b=pendingBatch.get(this);if(b)b.headers[k]=v;return Reflect.apply(setHeader,this,[k,v]);};
  proto.send=function(body){const b=pendingBatch.get(this);if(b){pendingBatch.delete(this);learn(b.url,b.method,b.headers,body);}return Reflect.apply(send,this,[body]);};
  proto.open=function(...args){
    const old=active.get(this);
    if(old){
      this.removeEventListener('readystatechange',old.done,true);
      this.removeEventListener('load',old.done,true);
      if(old.override){delete this.response;delete this.responseText;}
      active.delete(this);
    }
    pendingBatch.delete(this);
    const ret=Reflect.apply(open,this,args),meta=describe(args[1]);
    if(!meta)return ret;
    if(meta.batch)pendingBatch.set(this,{url:args[1],method:args[0],headers:{}});
    const entry={override:false,handled:false};
    entry.done=()=>{
      if(entry.handled||(this.readyState!=null&&this.readyState!==4))return;
      entry.handled=true;
      try{
        const json=this.responseType==='json';
        if(!json&&this.responseType&&this.responseType!=='text')return;
        const parsed=json?this.response:JSON.parse(this.responseText);
        const merged=handle(meta,parsed);
        if(!merged)return;
        if(json)Object.defineProperty(this,'response',{configurable:true,value:merged});
        else{
          const text=JSON.stringify(merged);
          Object.defineProperties(this,{responseText:{configurable:true,value:text},response:{configurable:true,value:text}});
        }
        entry.override=true;
      }catch{if(!meta.batch)notify({type:'list-error'});}
    };
    active.set(this,entry);
    this.addEventListener('readystatechange',entry.done,true);
    this.addEventListener('load',entry.done,true);
    return ret;
  };
})();
