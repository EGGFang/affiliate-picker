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
      rows.push({id,name:i.name,shop:i.shop_name,image:i.image,price:i.price??i.price_min,
        sold:i.sold,total:i.historical_sold,product:x.product_link,rate:x.default_commission_rate});
    }
    nextOffset=offset+limit;
    const count=Number(data.total_count);
    notify({type:'list',rows,keyword:meta.keyword,limit,offset,group,merge:meta.merge,
      totalCount:Number.isSafeInteger(count)&&count>0?count:0,rawCount:raw.length,size:items.size});
    // Leave offset, page size, total, trace and all native card fields intact.
    if(meta.merge)return {...body,data:{...data,list:Array.from(items.values())}};
  }
  const originalFetch=window.fetch;
  if(originalFetch)window.fetch=function(input,...rest){
    const meta=describe(input?.url||input);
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
  const proto=XMLHttpRequest.prototype,open=proto.open;
  const active=new WeakMap();
  proto.open=function(...args){
    const old=active.get(this);
    if(old){
      this.removeEventListener('readystatechange',old.done,true);
      this.removeEventListener('load',old.done,true);
      if(old.override){delete this.response;delete this.responseText;}
      active.delete(this);
    }
    const ret=Reflect.apply(open,this,args),meta=describe(args[1]);
    if(!meta)return ret;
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
