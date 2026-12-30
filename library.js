const PickerLibrary = (() => {
  'use strict';
  const C=PickerCSV;
  const fields=[['price','價格（元）'],['rate','分潤率（%）'],['fee','分潤額（元）'],['total','累計已售'],['sold','月銷數量']];
  const percent=value=>{
    const m=String(value??'').match(/(\d+(?:\.\d+)?)\s*[%％]/);
    return m ? Number(m[1]) : null;
  };
  function metrics(r){
    const rate=percent(r.rate);
    const fee=C.units(r.commission) ?? (rate==null || r.price==null?null:Math.round(r.price*rate+1e-8)/100);
    return {price:r.price,rate,fee,total:r.total,sold:r.sold};
  }
  function passes(r,rules){
    const m=metrics(r);
    return fields.every(([key])=>{
      const [lo,hi]=rules[key]||[null,null], n=m[key];
      return (lo==null && hi==null) || (Number.isFinite(n) && (lo==null||n>=lo) && (hi==null||n<=hi));
    });
  }
  function create(onUpdate){
    const saved=new Map(), prefix='item:', key='picker-filters';
    let rules={},ready=false,error='',writing=0,storage;
    const touched=new Set();
    function update(){
      onUpdate({ready,rules,error,writing});
    }
    function apply(k,v) {
      if(k===key){rules=v||{};return;}
      if(!/^item:\d+$/.test(k))return;
      const id=k.slice(prefix.length);
      if(!v) saved.delete(id);
      else if(v.id===id){delete v.long;saved.set(id,v);}
    }
    async function init(){
      try {
        storage=chrome.storage.local;
        chrome.storage.onChanged.addListener((changes,area)=>{
          if(area!=='local' || !Object.keys(changes).some(k=>k===key || k.startsWith(prefix)))return;
          for(const [k,change] of Object.entries(changes)){
            if(!ready)touched.add(k);
            apply(k,change.newValue);
          }
          update();
        });
        const all=await storage.get(null);
        for(const [k,v] of Object.entries(all)) if(!touched.has(k))apply(k,v);
      }catch{error='無法讀取本機暫存，請確認外掛已重新載入。';}
      ready=true;touched.clear();update();
    }
    function write(method,payload){
      writing++;
      if(!ready) for(const k of (method==='remove'?payload:Object.keys(payload)))touched.add(k);
      const failed=()=>{error='本機儲存失敗，請先匯出備份，並檢查擴充功能儲存空間。';};
      const finish=()=>{writing--;update();};
      try{storage[method](payload).catch(failed).finally(finish);}
      catch{failed();finish();}
      update();
    }
    function add(rows){
      const payload={};
      for(const r of rows){
        if(!/^\d+$/.test(r.id))continue;
        const old=saved.get(r.id)||{};
        const next={...old};
        for(const [k,v] of Object.entries(r)) if(v!=null && v!=='')next[k]=v;
        next.added=old.added||Date.now();
        saved.set(r.id,next);
        payload[prefix+r.id]=next;
      }
      if(Object.keys(payload).length)write('set',payload);
    }
    function remove(ids) {
      for(const id of ids)saved.delete(id);
      if(ids.length)write('remove',ids.map(id=>prefix+id));
    }
    function filters(next){rules=next;write('set',{[key]:next});}
    return {saved,init,add,remove,filters};
  }
  return {fields,metrics,passes,create};
})();
