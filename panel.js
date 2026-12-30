(() => {
  'use strict';
  const onList=()=>/^\/offer\/product_offer\/?$/.test(location.pathname);
  if(!onList()) return;
  const C=PickerCSV, L=PickerLibrary, cache=new Map(), marked=new Map();
  const txt=(el,sel)=>el.querySelector(sel)?.textContent.trim()||'';
  let serverIDs=new Set(),limit=20,selectionCount=0,panel,$,root,opened=false,section='filter';
  let draft=null,lastSelection='',busy=false,message='',fetched=0,lastUrl='',timer;
  let cardsNow=[],matches=0,ready=false,rules={},storageStatus='',storageError='',version=0,prior='',page=0;
  let filterDirty=false,pages,lastList;
  // Batch-link automation and housekeeping.
  let template=null,linking=null,loadsDone=0,lastLoadOk=false,batchErrors=0,replaySeq=0,lastExport=0,clearArmed=0,toastTimer;
  const replayWaiters=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const diag={batches:[],errors:[]};
  const note=(what,detail)=>{diag.errors.push({at:new Date().toISOString(),what,detail:String(detail??'').slice(0,200)});if(diag.errors.length>30)diag.errors.shift();};
  const db=L.create(state=>{
    ready=state.ready;rules=state.rules;storageError=state.error;
    storageStatus=state.writing?'儲存中…':ready?'已存本機':'讀取中…';
    version++;
    if($ && !filterDirty) fillRules();
    schedule();render(true);pages?.refresh();
  });
  const saved=db.saved;
  function remember(id,r){
    cache.delete(id);cache.set(id,r);
    if(cache.size>2500&&!serverIDs.has(cache.keys().next().value))cache.delete(cache.keys().next().value);
  }
  function schedule(){
    if(timer)return;
    timer=setTimeout(()=>{timer=null;readCards();},55);
  }
  function readCards(){
    if(!onList() || !$)return;
    const count=Number(txt(document,'#batch-bar .selected-num .emphasic')||0);
    const pageNo=Number(txt(document,'.PaginationNoTotal__wrap .page-page.active')||1);
    const input=document.querySelector('input[placeholder="輸入關鍵字搜尋"]')?.value.trim()||'';
    const cards=Array.from(document.querySelectorAll('.AffiliateItemCard'));
    const added=[]; cardsNow=[];matches=0;
    if(!count && selectionCount>0)marked.clear();
    cards.forEach((card,index)=>{
      const id=card.querySelector('a[href*="/offer/product_offer/"]')?.getAttribute('href')?.match(/\/product_offer\/(\d+)/)?.[1];
      if(!id)return;
      const old=cache.get(id)||{},img=card.querySelector('.ItemCard__image img');
      const record={...old,id,keyword:serverIDs.has(id)?old.keyword:old.keyword??input,
        position:(lastList?.merge?0:(pageNo-1)*limit)+index+1,
        price:old.price??C.units(txt(card,'.ItemCardPrice__wrap .price')),
        image:old.image||C.image(img?.getAttribute('src')||img?.dataset.src),
        name:old.name||txt(card,'.ItemCard__name'),
        total:old.total??C.units(txt(card,'.ItemCardSold__wrap').replace(/^已售出\s*/,'')),
        rate:txt(card,'.commRate').match(/[\d.]+\s*[%％]/)?.[0]||old.rate};
      remember(id,record);
      const box=card.querySelector('input[type=checkbox]');
      if(box?.checked){
        const first=!marked.has(id), prev=marked.get(id);
        if(first || (prev.sold==null && record.sold!=null) || (!prev.image && record.image)){
          marked.set(id,record);
          if(!saved.has(id)|| !saved.get(id).short) added.push(record);
        }
      }else marked.delete(id);
      const hit=L.passes(record,rules);
      if(hit)matches++;
      cardsNow.push({card,box,record,hit});
      filterCard(card,hit);
    });
    selectionCount=count;
    lastSelection=count+'|'+[...marked.keys()].sort().join(',');
    if(added.length)db.add(added);
    pages?.refresh();
    render();
  }
  function filterCard(card,hit) {
    const wrap=card.closest('.product-offer-item') ||
      (card.parentElement?.tagName==='SPAN' && card.parentElement.children.length===1?card.parentElement:card);
    if(!hit && !wrap.hasAttribute('data-picker-hidden')){
      wrap.dataset.pickerHidden=wrap.style.display||'';
      wrap.style.setProperty('display','none','important');
    }else if(hit && wrap.hasAttribute('data-picker-hidden')){
      wrap.style.display=wrap.dataset.pickerHidden;delete wrap.dataset.pickerHidden;
    }
  }
  function snapshot(){
    readCards();draft=new Map([...saved,...cache,...marked]);
    ++fetched; busy=false;lastUrl='';message='';opened=!!linking;render(true);prefill();
  }
  document.addEventListener('click',event=>{
    if(!onList() || !event.target.closest)return;
    const button=event.target.closest('button');
    if(button?.closest('#batch-bar') && button.textContent.includes('批量取得連結'))snapshot();
    if(event.target.closest('.AffiliateItemCard,#batch-bar'))schedule();
  },true);
  document.addEventListener('change',e=>{
    if(e.target.type==='checkbox'){
      queueMicrotask(readCards);schedule();
    }
  },true);
  document.addEventListener('sp-picker-v1',event=>{
    if(!onList()||typeof event.detail!=='string'||event.detail.length>4000000)return;
    try{
      const data=JSON.parse(event.detail);
      if(data.type==='list' && Array.isArray(data.rows)){
        if(+data.limit>0 && +data.limit<=200)limit=Number(data.limit);
        lastList=data;
        if(!data.merge)serverIDs=new Set();
        for(const row of data.rows){
          if(!/^\d+$/.test(row.id))continue;
          serverIDs.add(row.id);remember(row.id,C.normalize(row,String(data.keyword||'')));
        }
        schedule();
      }
      if(data.type==='list'||data.type==='list-error')pages?.accept(data);
      if(data.type==='batch-template'){template={keys:data.keys,at:Date.now()};render(true);}
      if(data.type==='batch-replay'){const w=replayWaiters.get(data.seq);if(w)w(data);}
      if(data.type==='batch-error'){
        batchErrors++;note('batch-error',(data.code??'')+' '+(data.msg||''));
        message='蝦皮這次沒有產生連結'+(data.msg?'：'+data.msg:'')+'。';render(true);
      }
      const csvURL=data.type==='csv'?C.resolveURL(data.url):null;
      if(data.type==='csv' && !csvURL){
        note('csv-url',data.url);message='無法辨識蝦皮回傳的檔案位址，請改用「匯入官方 CSV」。';render(true);
      }
      if(csvURL && csvURL!==lastUrl && draft){
        lastUrl=csvURL;
        load(async()=>{
          const res=await fetch(csvURL,{credentials:'same-origin',redirect:'error',mode:'same-origin',signal:AbortSignal.timeout(18000)});
          if(!res.ok || Number(res.headers.get('content-length'))>5000000)throw Error('無法讀取官方檔案。');
          return res.text();
        },draft);
      }
    }catch{}
  });
  async function load(read,records){
    const seq=++fetched;busy=true;message='正在比對官方 CSV…';render(true);
    let ok=false;
    try{
      const source=await read();
      if(seq!==fetched)return;
      if(source.length>5000000)throw Error('檔案過大。');
      const items=C.official(source);
      db.add(C.join(items,records));message='';ok=true;
      if(linking)linking.returned=items.length;
    }catch(e){
      if(seq!==fetched)return;
      note('csv-read',e.message);
      message=(e instanceof TypeError||e.name==='TimeoutError'?'未能自動讀取。':e.message)+' 請匯入官方 CSV。';
    }finally{
      if(seq===fetched){busy=false;opened=true;section='export';loadsDone++;lastLoadOk=ok;render(true);}
    }
  }

  // ---- Promo links for everything saved, past Shopee's 100-per-batch limit ----
  async function waitUntil(fn,ms,step=200){
    const end=Date.now()+ms;
    while(Date.now()<end){const v=fn();if(v)return v;await sleep(step);}
    return null;
  }
  // Resolves true once a CSV load that started after `since` finished OK.
  async function waitLoad(since,errorsBefore,ms){
    const hit=await waitUntil(()=>loadsDone>since||batchErrors>errorsBefore||(linking&&linking.stop),ms);
    return !!hit&&loadsDone>since&&lastLoadOk;
  }
  // Ask the page script to send another batch in the form Shopee's own UI used.
  function replay(items){
    return new Promise(resolve=>{
      const seq=++replaySeq,since=loadsDone,errs=batchErrors;
      draft=new Map([...saved,...cache]);lastUrl='';
      const timer=setTimeout(()=>{replayWaiters.delete(seq);note('replay','timeout');resolve(false);},60000);
      replayWaiters.set(seq,async r=>{
        replayWaiters.delete(seq);
        if(!r.ok){
          clearTimeout(timer);
          note('replay',r.error||('HTTP '+r.status+' '+(r.code??'')+' '+(r.msg||'')));
          if(r.error==='unknown-shape'){template=null;}
          resolve(false);return;
        }
        const ok=await waitLoad(since,errs,45000);clearTimeout(timer);resolve(ok);
      });
      document.dispatchEvent(new CustomEvent('sp-batch-replay',{detail:JSON.stringify({seq,items:items.map(r=>({id:r.id,shopid:r.shopid||''})),sub:validSubs()?subValues():null})}));
    });
  }
  // Fallback for products shown in the current list: tick them, open Shopee's
  // batch window and press its button, the same as doing it by hand.
  async function pageBatch(items){
    const want=new Set(items.map(r=>r.id));
    for(const c of cardsNow){
      if(!c.box)continue;
      const should=want.has(c.record.id);
      if(c.box.checked!==should){c.box.click();await sleep(15);}
    }
    await sleep(500);readCards();
    const btn=[...document.querySelectorAll('#batch-bar button')].find(b=>b.textContent.includes('批量取得連結'));
    if(!btn||btn.disabled){linking.note='找不到蝦皮的「批量取得連結」按鈕。';return false;}
    const since=loadsDone,errs=batchErrors;
    btn.click();
    const dialog=await waitUntil(()=>[...document.querySelectorAll('[role="dialog"],.ant-modal-content')].find(e=>e.getClientRects().length&&/取得連結|sub[_ ]?id/i.test(e.textContent)),10000);
    if(!dialog){linking.note='蝦皮的批量視窗沒有出現。';return false;}
    await sleep(900); // let the Sub_id prefill finish
    const ok=[...dialog.querySelectorAll('button')].find(b=>/取得連結|確定|確認/.test(b.textContent)&&!/取消/.test(b.textContent));
    if(!ok){linking.note='找不到批量視窗裡的「取得連結」按鈕，請手動按一下。';return false;}
    ok.click();
    const done=await waitLoad(since,errs,45000);
    // Close a result window if the site leaves one open.
    const open=[...document.querySelectorAll('.ant-modal-wrap,[role="dialog"]')].find(e=>e.getClientRects().length);
    open?.querySelector('.ant-modal-close,[aria-label="Close"],[aria-label="關閉"]')?.click();
    return done;
  }
  async function getAllLinks(){
    if(linking){linking.stop=true;render(true);return;}
    if(!validSubs()){opened=true;section='export';$('subBox').open=true;subHint='Sub_id 僅限英文字母和數字。';render(true);return;}
    linking={stop:false,done:0,total:0,batch:0,note:''};
    const skipped=new Set();
    message='';render(true);
    try{
      while(!linking.stop){
        const missing=exportRows().filter(r=>!r.short&&!skipped.has(r.id));
        linking.total=linking.done+missing.length;render(true);
        if(!missing.length)break;
        const chunk=missing.slice(0,100);linking.batch++;linking.returned=null;
        let ok=false,mode='';
        if(template){mode='replay';ok=await replay(chunk);}
        if(!ok&&!linking.stop){
          const shown=new Set(cardsNow.map(c=>c.record.id)),inList=chunk.filter(r=>shown.has(r.id));
          if(inList.length){mode='page';ok=await pageBatch(inList);}
          else if(!template){linking.note='這些商品不在目前的清單裡。請先在蝦皮搜尋到它們並顯示出來，外掛就能接著自動完成；之後的批次不用再顯示。';break;}
        }
        const got=chunk.filter(r=>saved.get(r.id)?.short).length;
        linking.done+=got;
        diag.batches.push({at:new Date().toISOString(),mode,size:chunk.length,returned:linking.returned,linked:got});
        if(diag.batches.length>30)diag.batches.shift();
        if(!got){
          if(linking.stop)break;
          // Don't loop forever on products Shopee won't link.
          chunk.forEach(r=>skipped.add(r.id));
          linking.note=linking.note||'有 '+chunk.length+' 件蝦皮沒有回傳連結，已先跳過。';
        }else if(got<chunk.length){
          chunk.filter(r=>!saved.get(r.id)?.short).forEach(r=>skipped.add(r.id));
          linking.note=(chunk.length-got)+' 件蝦皮沒有回傳連結（可能已下架或不在分潤計畫），已先跳過。';
        }
        render(true);
        if(!exportRows().some(r=>!r.short&&!skipped.has(r.id)))break;
        await sleep(1200);
      }
    }finally{
      const left=exportRows().filter(r=>!r.short).length,n=linking.note,stopped=linking.stop,done=linking.done;
      linking=null;
      message=stopped?'已停止，完成 '+done+' 件。':left?(n||('還有 '+left+' 件沒有推廣連結。')):'全部都有推廣連結了。';
      render(true);
    }
  }
  function toast(text){
    const el=$('note');el.textContent=text;el.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},2600);
  }
  function addAll(){
    const rows=cardsNow.filter(c=>c.hit).map(c=>c.record);
    if(!rows.length)return;
    const before=saved.size;db.add(rows);
    toast('已加入 '+(saved.size-before)+' 件新商品，暫存共 '+saved.size+' 件');
  }
  const unexported=()=>exportRows().some(r=>(r.added||0)>lastExport);
  function clearSaved(){
    if(!saved.size)return;
    if(clearArmed>Date.now()){
      clearArmed=0;const n=saved.size;db.remove([...saved.keys()]);page=0;message='';
      toast('已清空 '+n+' 件暫存');render(true);return;
    }
    clearArmed=Date.now()+5000;render(true);
    setTimeout(()=>render(true),5100);
  }
  async function copyDiag(){
    const data=exportRows();
    const info={version:chrome.runtime.getManifest().version,at:new Date().toISOString(),
      browser:(navigator.userAgent.match(/(Edg|Firefox|Chrome)\/[\d.]+/)||[''])[0],
      saved:data.length,linked:data.filter(r=>r.short).length,noShopId:data.filter(r=>!r.shopid).length,
      shownInList:cardsNow.length,learnedBatchFormat:template?template.keys:null,
      lastList:lastList?{limit:lastList.limit,totalCount:lastList.totalCount,size:lastList.size}:null,
      batches:diag.batches,errors:diag.errors,message};
    const text=JSON.stringify(info,null,2);
    try{await navigator.clipboard.writeText(text);}
    catch{const t=document.createElement('textarea');t.value=text;root.append(t);t.select();document.execCommand('copy');t.remove();}
    toast('已複製診斷資訊，可以貼給我們');
  }

  function mount(){
    if(panel || !document.body)return;
    panel=document.createElement('div');panel.id='tw-affiliate-picker';
    panel.style.cssText='all:initial;position:fixed;z-index:995;left:0;top:0;width:0;height:0';
    root=panel.attachShadow({mode:'closed'});
    root.innerHTML=`<style>
      :host{color-scheme:light}
      *{box-sizing:border-box} [hidden]{display:none!important}
      .ui{--text:#0f1115;--text2:#4d5461;--text3:#858b96;--line:#e6e8ec;--line2:#d3d7de;--bg:#f6f7f9;--soft:#f1f2f5;--accent:#2563eb;--accent-soft:#eef3fe;--ok:#16a34a;--warn:#b45309;--warn-soft:#fff7e6;--bad:#dc2626;
        font:14px/1.55 Inter,"PingFang TC","Noto Sans TC","Microsoft JhengHei UI","Microsoft JhengHei",system-ui,sans-serif;color:var(--text);-webkit-font-smoothing:antialiased;letter-spacing:.01em}
      svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
      button,input,select{font:inherit;color:inherit;letter-spacing:inherit}
      button{cursor:pointer}
      :focus-visible{outline:2px solid var(--accent);outline-offset:2px}
      .drawer{position:fixed;left:16px;top:16px;bottom:16px;width:min(392px,calc(100vw - 32px));display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:18px;box-shadow:0 24px 64px -16px rgba(16,24,40,.32),0 2px 6px rgba(16,24,40,.06);overflow:hidden;animation:in .22s cubic-bezier(.2,.7,.2,1)}
      @keyframes in{from{opacity:0;transform:translateX(-12px)}}
      .head{display:flex;align-items:center;gap:12px;padding:16px 16px 12px}
      .logo{width:34px;height:34px;border-radius:10px;background:var(--text);color:#fff;display:grid;place-items:center;font-weight:700;font-size:13px;letter-spacing:0}
      .head h2{margin:0;font-size:15.5px;font-weight:700;line-height:1.3}
      .head small{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text3)}
      .head small::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ok)}
      .head small.bad::before{background:var(--bad)}
      .icon{margin-left:auto;width:32px;height:32px;border:0;border-radius:9px;background:transparent;color:var(--text2);display:grid;place-items:center}
      .icon:hover{background:var(--soft);color:var(--text)}
      .update{display:flex;align-items:center;gap:10px;margin:0 16px 10px;padding:10px 12px;border-radius:12px;background:var(--accent-soft);color:#1d4fd7;font-size:13px;font-weight:600;text-decoration:none}
      .update span{flex:1}.update b{padding:4px 10px;border-radius:7px;background:var(--accent);color:#fff;font-size:12px}
      .update:hover b{background:#1d4fd7}
      .progress{height:6px;border-radius:3px;background:var(--soft);overflow:hidden;margin:2px 0 10px}
      .progress i{display:block;height:100%;width:0;background:var(--accent);border-radius:3px;transition:width .4s}
      .btn.danger{color:var(--bad)}.btn.danger.armed{background:#fef2f2;border-color:#fecaca}
      #linkStatus{margin:0 0 10px;font-size:12.5px;color:var(--text2)}#linkStatus:empty{display:none}
      .updated{margin:0 16px 10px;padding:10px 12px;border-radius:12px;background:#ecfdf3;color:#15803d;font-size:13px;font-weight:600}
      #problem:not(:empty){margin:0 16px 10px;padding:9px 12px;border-radius:10px;background:#fef2f2;color:var(--bad);font-size:13px}
      .stats{display:grid;grid-template-columns:repeat(4,1fr);margin:0 16px;border:1px solid var(--line);border-radius:12px}
      .stats div{padding:8px 10px;min-width:0}.stats div+div{border-left:1px solid var(--line)}
      .stats b{display:block;font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.3}
      .stats span{display:block;font-size:11.5px;color:var(--text3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .tabs{display:flex;gap:4px;margin:12px 16px 0;padding:4px;background:var(--soft);border-radius:11px}
      .tabs button{flex:1;height:32px;border:0;border-radius:8px;background:transparent;color:var(--text2);font-size:13px;font-weight:600}
      .tabs button:hover{color:var(--text)}
      .tabs button.active{background:#fff;color:var(--text);box-shadow:0 1px 2px rgba(16,24,40,.08),0 0 0 1px rgba(16,24,40,.04)}
      .body{flex:1;overflow:auto;padding:14px 16px 16px;overscroll-behavior:contain}
      article{display:flex;flex-direction:column;gap:12px}
      .card{border:1px solid var(--line);border-radius:14px;padding:14px}
      .card-h{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:10px}
      h3{margin:0;font-size:14px;font-weight:700}
      .card-h small,.muted{font-size:12px;color:var(--text3)}
      p{margin:0;overflow-wrap:anywhere}
      #ranges{display:flex;flex-direction:column;gap:8px}
      .range{display:grid;grid-template-columns:minmax(0,1fr) 84px 10px 84px;align-items:center;gap:6px}
      .range span{font-size:13px;color:var(--text2)}.range i{font-style:normal;color:var(--text3);text-align:center}
      input:not([type=checkbox]),select{width:100%;height:34px;padding:0 10px;border:1px solid var(--line2);border-radius:9px;background:#fff;font-size:13px;font-variant-numeric:tabular-nums;transition:border-color .15s,box-shadow .15s}
      input:not([type=checkbox]):focus,select:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px rgba(37,99,235,.14)}
      input::placeholder{color:#b0b5bd}
      input:invalid{border-color:var(--bad)}
      select{appearance:none;-webkit-appearance:none;padding-right:30px;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23858b96' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 9px center/14px;cursor:pointer}
      .btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:36px;padding:0 14px;border-radius:9px;border:1px solid var(--line2);background:#fff;font-size:13px;font-weight:600;white-space:nowrap;transition:background .15s,border-color .15s,transform .08s}
      .btn:hover{background:#fafafb;border-color:#b9bec8}.btn:active{transform:scale(.98)}
      .btn.primary{background:var(--text);border-color:var(--text);color:#fff}.btn.primary:hover{background:#2a2e36}
      .btn.ghost{border-color:transparent;background:transparent;color:var(--text2)}.btn.ghost:hover{background:var(--soft)}
      .btn.block{width:100%}.btn.lg{height:42px;font-size:14px;border-radius:11px}
      .btn:disabled{background:var(--soft);border-color:var(--soft);color:#a3a8b1;cursor:default;transform:none}
      .row2{display:flex;gap:8px;margin-top:12px}.row2 .btn{flex:1}
      .note{padding:9px 12px;border-radius:10px;background:var(--bg);color:var(--text2);font-size:13px}
      .note:empty{display:none}
      .err:not(:empty){margin-top:8px;font-size:12.5px;color:var(--bad)}
      .warn:not(:empty){padding:9px 12px;border-radius:10px;background:var(--warn-soft);color:var(--warn);font-size:12.5px}
      .switch{display:flex;align-items:center;gap:10px;font-size:13.5px;font-weight:600;cursor:pointer}
      .switch input{position:absolute;opacity:0;pointer-events:none}
      .track{position:relative;width:36px;height:20px;border-radius:10px;background:var(--line2);flex-shrink:0;transition:background .15s}
      .track::after{content:"";position:absolute;left:2px;top:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.2);transition:transform .18s cubic-bezier(.2,.7,.2,1)}
      .switch input:checked+.track{background:var(--accent)}.switch input:checked+.track::after{transform:translateX(16px)}
      .switch input:focus-visible+.track{outline:2px solid var(--accent);outline-offset:2px}
      #pageStatus{margin:10px 0;font-size:12.5px;color:var(--text2);font-variant-numeric:tabular-nums}
      .search{position:relative}.search svg{position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--text3)}
      .search input{padding-left:34px;height:38px}
      #listBody{display:flex;flex-direction:column}
      .item{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}
      .item:last-child{border-bottom:0}
      .item img{width:44px;height:44px;border-radius:9px;object-fit:cover;background:var(--soft);flex-shrink:0}
      .item div{flex:1;min-width:0}
      .item b{display:block;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .item small{display:block;font-size:12px;color:var(--text3);font-variant-numeric:tabular-nums}
      .item small.linked{color:var(--ok)}
      .item button{height:28px;padding:0 9px;border:1px solid var(--line);border-radius:7px;background:#fff;color:var(--text2);font-size:12px}
      .item button:hover{border-color:#fecaca;background:#fef2f2;color:var(--bad)}
      .empty{padding:28px 0;text-align:center;color:var(--text3);font-size:13px}
      .pager{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--line)}
      .pager small{font-size:12px;color:var(--text3);font-variant-numeric:tabular-nums}
      .pager .btn{height:30px;padding:0 10px;font-size:12px}
      label.field{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:600;color:var(--text2)}
      details summary{list-style:none;display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:13.5px;font-weight:700}
      details summary::-webkit-details-marker{display:none}
      details summary::after{content:"";width:8px;height:8px;border-right:2px solid var(--text3);border-bottom:2px solid var(--text3);transform:rotate(45deg) translateY(-3px);transition:transform .2s}
      details[open] summary::after{transform:rotate(-135deg)}
      details[open] summary{margin-bottom:12px}
      #subFields{display:grid;grid-template-columns:1fr 1fr;gap:8px}#subFields input:last-child{grid-column:1/-1}
      #subHelp{display:block;margin:8px 0;font-size:12px;color:var(--text3);white-space:pre-line}
      .foot{padding:12px 16px 16px;border-top:1px solid var(--line);display:flex;flex-direction:column;gap:8px;background:#fff}
      .pill{position:fixed;left:16px;bottom:84px;display:flex;align-items:center;gap:10px;height:44px;padding:0 16px 0 6px;border:0;border-radius:22px;background:var(--text);color:#fff;box-shadow:0 10px 28px -8px rgba(16,24,40,.5);transition:transform .15s,box-shadow .15s}
      .pill:hover{transform:translateY(-1px);box-shadow:0 14px 32px -8px rgba(16,24,40,.55)}
      .pill .logo{width:32px;height:32px;border-radius:50%;background:#fff;color:var(--text);font-size:12px}
      .pill b{font-size:13.5px;font-weight:700}.pill span{font-size:12.5px;color:rgba(255,255,255,.72);font-variant-numeric:tabular-nums}
      .pill.ready{background:var(--bad)}
      .pill i{position:absolute;top:4px;left:30px;width:10px;height:10px;border-radius:50%;background:#3b82f6;border:2px solid var(--text)}
      @media (max-height:640px){.head{padding:12px 14px 8px}.stats b{font-size:14px}.body{padding:10px 14px 12px}.card{padding:12px}.foot{padding:10px 14px 12px}}
    </style>
    <div class="ui">
    <section class="drawer" hidden role="dialog" aria-label="分潤選品助手">
      <header class="head">
        <span class="logo">AP</span>
        <div><h2>分潤選品助手</h2><small id="storage"></small></div>
        <button id="close" class="icon" aria-label="收合 (Esc)" title="收合 (Esc)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </header>
      <a id="update" class="update" hidden target="_blank" rel="noopener"><span id="updateText"></span><b>更新</b></a>
      <p id="updated" class="updated" role="status" hidden></p>
      <p id="note" class="updated" role="status" hidden></p>
      <div id="problem" role="alert"></div>
      <div id="stats" class="stats">
        <div><b id="stSel">0</b><span>已勾選 / 100</span></div>
        <div><b id="stSaved">0</b><span>暫存</span></div>
        <div><b id="stDone">0</b><span>已配對</span></div>
        <div><b id="stTodo">0</b><span>待補連結</span></div>
      </div>
      <nav class="tabs" role="tablist"><button data-tab="filter" role="tab">商品篩選</button><button data-tab="list" role="tab">暫存清單</button><button data-tab="export" role="tab">匯出 CSV</button></nav>
      <div class="body" id="body">
        <article id="filter">
          <div class="card">
            <div class="card-h"><h3>篩選條件</h3><small>留空代表不限</small></div>
            <div id="ranges"></div>
            <p class="err" id="ruleError"></p>
            <div class="row2"><button id="reset" class="btn ghost">重設</button><button class="btn primary" id="saveRule">套用篩選</button></div>
          </div>
          <p id="result" class="note"></p>
          <button id="addAll" class="btn block"></button>
          <div class="card">
            <label class="switch"><input id="autoCollect" type="checkbox" checked><span class="track"></span>自動載入到最後一頁</label>
            <p id="pageStatus"></p>
            <button id="openGrid" class="btn block">載入全部</button>
          </div>
        </article>
        <article id="list" hidden>
          <label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="find" placeholder="搜尋商品、編號或商店" aria-label="搜尋暫存"></label>
          <div id="listBody"></div>
          <footer class="pager"><button id="prev" class="btn">上一頁</button><small id="page"></small><button id="next" class="btn">下一頁</button></footer>
          <button id="clearAll" class="btn ghost danger block">清空暫存</button>
        </article>
        <article id="export" hidden>
          <p id="summary" class="note" role="status"></p>
          <div class="card">
            <div class="card-h"><h3>推廣連結</h3><small id="linkCount"></small></div>
            <div class="progress"><i id="linkBar"></i></div>
            <p id="linkStatus" class="muted"></p>
            <button id="getLinks" class="btn primary block"></button>
          </div>
          <label class="field">匯出格式<select id="mode"><option value="official">蝦皮官方版（9 欄）</option><option value="full">明細版（12 欄）</option></select></label>
          <details id="subBox" class="card"><summary>Sub_id（選填）</summary>
            <div id="subFields"></div>
            <small id="subHelp">僅限英文字母和數字。會帶入下一次蝦皮批量視窗，既有連結不會變更。</small>
            <p id="subWarn" class="warn"></p>
            <button id="officialBatch" class="btn block">開啟蝦皮批量取得連結</button>
          </details>
          <p id="warn" class="warn"></p>
        </article>
      </div>
      <footer class="foot" id="exportFoot" hidden>
        <button id="save" class="btn primary lg block" disabled>下載 CSV</button>
        <button id="import" class="btn block">匯入官方 CSV</button><input id="file" type="file" accept=".csv,text/csv" hidden>
        <button id="diag" class="btn ghost block" style="height:30px;font-size:12px">複製診斷資訊</button>
      </footer>
    </section>
    <button id="pill" class="pill" aria-expanded="false"><span class="logo">AP</span><b id="pillLabel">選品助手</b><span id="pillMeta"></span><i id="pillDot" hidden></i></button>
    </div>`;
    $=id=>root.getElementById(id);
    for(const [key,title] of L.fields){
      const row=document.createElement('div');row.className='range';
      const name=document.createElement('span');name.textContent=title;row.append(name);
      for(const side of ['min','max']){
        const el=document.createElement('input');
        el.id=key+side;el.type='number';el.min='0';el.step='any';el.placeholder=side==='min'?'最低':'最高';
        el.inputMode='decimal';
        el.setAttribute('aria-label',title+(side==='min'?'最低值':'最高值'));
        el.oninput=()=>{filterDirty=true;};
        el.onkeydown=e=>{if(e.key==='Enter')applyRules();};
        row.append(el);
        if(side==='min'){const dash=document.createElement('i');dash.textContent='–';row.append(dash);}
      }
      $('ranges').append(row);
    }
    for(let i=1;i<=5;i++){
      const el=document.createElement('input');el.type='text';el.id='sub'+i;
      el.placeholder='Sub_id'+i;el.setAttribute('aria-label',el.placeholder);
      el.autocomplete='off';el.pattern='[a-zA-Z0-9]*';
      el.oninput=()=>{subHint='';drawExport();};$('subFields').append(el);
    }
    $('officialBatch').onclick=()=>{
      const b=[...document.querySelectorAll('#batch-bar button')].find(v=>v.textContent.includes('批量取得連結'));
      if(b && !b.disabled && validSubs())b.click();
      else {subHint='請先在蝦皮商品頁勾選本批商品。';drawExport();}
    };
    $('pill').onclick=()=>{opened=!opened;render(true);};
    $('close').onclick=()=>{opened=false;render(true);};
    root.addEventListener('keydown',e=>{if(e.key==='Escape'&&opened){opened=false;render(true);$('pill').focus();}});
    // Update notice written by background.js. The user decides when to update.
    const installed=chrome.runtime.getManifest().version;
    const newer=(a,b)=>{const x=String(a).split('.').map(Number),y=String(b).split('.').map(Number);
      for(let i=0;i<3;i++){if((x[i]||0)!==(y[i]||0))return (x[i]||0)>(y[i]||0);}return false;};
    const showUpdate=u=>{
      const on=!!(u&&u.version&&newer(u.version,installed));
      $('update').hidden=!on;$('pillDot').hidden=!on;
      if(on){
        $('updateText').textContent='有新版本 v'+u.version+'（目前 v'+installed+'）';
        $('update').href=u.page_url||'https://flozium.com/zh-tw/extensions/affiliate-picker';
      }
    };
    chrome.storage.local.get('floziumUpdate').then(r=>showUpdate(r.floziumUpdate)).catch(()=>{});
    // Tell the user once that the helper updated the extension in the background.
    chrome.storage.local.get('floziumAutoUpdated').then(({floziumAutoUpdated:u})=>{
      if(!u||u.seen||u.to!==installed)return;
      $('updated').textContent=(chrome.i18n.getMessage('updatedTo')||'已自動更新到 v$1').replace('$1',u.to);
      $('updated').hidden=false;
      chrome.storage.local.set({floziumAutoUpdated:{...u,seen:true}}).catch(()=>{});
      setTimeout(()=>{$('updated').hidden=true;},8000);
    }).catch(()=>{});
    // A new version was downloaded but is waiting because this tab is open.
    const showPending=on=>{
      if(!on)return;
      $('update').hidden=false;$('pillDot').hidden=false;$('update').removeAttribute('href');
      $('updateText').textContent='新版本已經下載好了';$('update').querySelector('b').textContent='立即套用';
      $('update').onclick=e=>{
        e.preventDefault();applying=true;
        $('updateText').textContent='正在套用新版本…';
        chrome.runtime.sendMessage({type:'apply-update'}).catch(()=>{});
      };
    };
    chrome.storage.local.get('floziumPendingReload').then(r=>showPending(r.floziumPendingReload)).catch(()=>{});
    chrome.storage.onChanged.addListener((c,area)=>{
      if(area!=='local')return;
      if(c.floziumUpdate)showUpdate(c.floziumUpdate.newValue);
      if(c.floziumPendingReload)showPending(c.floziumPendingReload.newValue);
    });
    // After the extension reloads, this panel keeps showing on the page but no
    // longer runs. Say so, instead of showing stale information.
    let applying=false;
    const alive=()=>{try{return !!chrome.runtime?.id;}catch{return false;}};
    const watch=setInterval(()=>{
      if(alive())return;
      clearInterval(watch);
      if(applying){location.reload();return;}
      $('update').hidden=false;$('pillDot').hidden=false;$('update').removeAttribute('href');
      $('updateText').textContent='插件已更新，重新整理頁面就能使用新版';$('update').querySelector('b').textContent='重新整理';
      $('update').onclick=e=>{e.preventDefault();location.reload();};
    },applying?300:1000);
    for(const b of root.querySelectorAll('[data-tab]'))b.onclick=()=>show(b.dataset.tab);
    $('reset').onclick=()=>{filterDirty=false;$('ruleError').textContent='';db.filters({});readCards();};
    $('saveRule').onclick=applyRules;
    $('find').oninput=()=>{page=0;render(true);};
    $('prev').onclick=()=>{page--;render(true);};$('next').onclick=()=>{page++;render(true);};
    $('mode').onchange=()=>render(true);
    $('import').onclick=()=>$('file').click();
    $('file').onchange=()=>{
      const f=$('file').files?.[0];$('file').value='';if(!f)return;
      readCards();
      load(()=>{if(f.size>5000000)throw Error('檔案過大。');return f.text();},new Map([...saved,...cache,...marked]));
    };
    $('save').onclick=download;
    $('addAll').onclick=addAll;
    $('getLinks').onclick=getAllLinks;
    $('clearAll').onclick=clearSaved;
    $('diag').onclick=copyDiag;
    chrome.storage.local.get('picker-last-export').then(r=>{lastExport=r['picker-last-export']||0;render(true);}).catch(()=>{});
    document.body.append(panel);
    pages=PickerPages({root,onList,readCards,getCards:()=>cardsNow,initial:lastList});
    $('openGrid').onclick=()=>{
      if(filterDirty){applyRules();if(filterDirty)return;}
      pages.open();
    };
    fillRules();readCards();render(true);
    new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','checked','src'],characterData:true});
    setInterval(()=>{panel.style.display=onList()?'block':'none';if(onList())readCards();},1400);
  }

  function show(tab){
    opened=true;section=tab;$('body').scrollTop=0;
    render(true);
  }
  function fillRules(){
    for(const [k] of L.fields){
      $(k+'min').value=rules[k]?.[0]??'';
      $(k+'max').value=rules[k]?.[1]??'';
    }
  }
  function applyRules(){
    const next={};
    for(const [k,title] of L.fields){
      const els=[$(k+'min'),$(k+'max')];
      const [lo,hi]=els.map(el=>el.value===''?null:+el.value);
      if(els.some(el=>!el.validity.valid)||(lo!=null && hi!=null && lo>hi)){
        $('ruleError').textContent=title+' 請填非負數，最低值不可大於最高值。';return;
      }
      if(lo!=null || hi!=null)next[k]=[lo,hi];
    }
    filterDirty=false;page=0;$('ruleError').textContent='';
    db.filters(next);readCards();render(true);
  }
  function drawList(){
    const word=$('find').value.trim().toLowerCase();
    const rows=[...saved.values()].filter(r=>!word||[r.name,r.id,r.shop,r.keyword].join(' ').toLowerCase().includes(word))
      .sort((a,b)=>b.added-a.added);
    const max=Math.max(1,Math.ceil(rows.length/20));
    page=Math.max(0,Math.min(max-1,page));$('prev').disabled=!page;$('next').disabled=page>=max-1;
    $('page').textContent=(page+1)+' / '+max+'　共 '+rows.length+' 件';
    const frag=document.createDocumentFragment();
    if(!rows.length){
      const blank=document.createElement('p');blank.className='empty';blank.textContent=word?'找不到符合的商品':'尚未暫存商品';frag.append(blank);
    }
    for(const r of rows.slice(page*20,page*20+20)){
      const row=document.createElement('div');row.className='item';
      if(r.image && C.image(r.image)){
        const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
        img.src=C.image(r.image);img.onerror=()=>img.remove();row.append(img);
      }
      const d=document.createElement('div'),name=document.createElement('b'),info=document.createElement('small');
      name.textContent=r.name||r.id;name.title=name.textContent;
      info.textContent='$'+(r.price??'—')+' · '+(r.rate||'—')+(r.short?' · 已配對連結':'');if(r.short)info.className='linked';
      d.append(name,info);row.append(d);
      const del=document.createElement('button');del.textContent='移除';
      del.onclick=()=>{if(!r.short || confirm('移除此商品及已配對的短連結？'))db.remove([r.id]);};
      row.append(del);frag.append(row);
    }
    const scroll=$('listBody').scrollTop;$('listBody').replaceChildren(frag);
    const index=page+'|'+word;
    $('listBody').scrollTop=$('listBody').dataset.index===index?scroll:0;
    $('listBody').dataset.index=index;
  }
  let subHint='',subTimer;
  const subValues=()=>Array.from($('subFields').children,e=>e.value.trim());
  const validSubs=()=>subValues().every(v=>/^[a-zA-Z0-9]*$/.test(v));
  function prefill(){
    clearInterval(subTimer);
    const values=subValues();
    if(!values.some(Boolean))return;
    if(!validSubs()){
      subHint='Sub_id 僅限英文字母和數字。';
      opened=true;section='export';$('subBox').open=true;render(true);return;
    }
    let attempts=0;
    subTimer=setInterval(()=>{
      const dialog=[...document.querySelectorAll('[role="dialog"],.ant-modal-content')].find(e=>
        /sub[_ ]?id/i.test(e.textContent)&&!e.closest('[aria-hidden="true"],[hidden],[style*="display: none"]'));
      const fields=dialog?[...dialog.querySelectorAll('input[type=text],input:not([type])')].filter(e=>!e.disabled&&!e.readOnly):[];
      if(fields.length!==5){
        if(++attempts<60)return;
        clearInterval(subTimer);subHint='未辨識到 5 個 Sub_id 欄位，請在蝦皮視窗手動填寫。';return;
      }
      clearInterval(subTimer);
      const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
      fields.forEach((field,i)=>{
        if(!values[i]||field.value)return;
        set.call(field,values[i]);
        field.dispatchEvent(new Event('input',{bubbles:true}));
        field.dispatchEvent(new Event('change',{bubbles:true}));
      });
      subHint='請在蝦皮視窗核對 Sub_id，再按「取得連結」。';
    },100);
  }
  const exportRows=()=>[...saved.values()].sort((a,b)=>a.added-b.added);
  function download(){
    const data=exportRows();if(!data.length||busy)return;
    const rows=C.table(data,{mode:$('mode').value});
    const url=URL.createObjectURL(new Blob([C.encode(rows)],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a'),date=new Date();
    const stamp=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,19).replace(/\D/g,'');
    a.download='蝦皮選品_'+($('mode').value==='full'?'明細版':'蝦皮官方版')+'_'+data.length+'筆_'+stamp+'.csv';
    a.href=url;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    lastExport=Date.now();chrome.storage.local.set({'picker-last-export':lastExport}).catch(()=>{});
    message='已匯出 '+data.length+' 件。不需要了可以到「暫存清單」清空。';render(true);
  }
  function drawExport(){
    const data=exportRows(),count=data.length,links=data.filter(r=>!r.short).length;
    $('summary').textContent=busy?'正在比對官方 CSV…':'暫存 '+count+' 件　已有推廣連結 '+(count-links)+' 件';
    $('subWarn').textContent=validSubs()?subHint:'Sub_id 僅限英文字母和數字。';
    $('officialBatch').disabled=!validSubs()||busy;
    const warn=[];
    if(message && !busy)warn.push(message);
    if(links)warn.push(links+' 件尚無推廣連結，匯出時留空。');
    if($('mode').value==='full'){
      const noSold=data.filter(r=>r.sold==null).length;
      if(noSold)warn.push(noSold+' 件缺少月銷數量，月銷量和估算金額留空。');
    }
    $('warn').textContent=warn.join(' ');
    $('save').disabled=!count||busy||!!linking;$('import').disabled=busy||!!linking;
    const linked=count-links;
    $('linkCount').textContent='已配對 '+linked+' / '+count;
    $('linkBar').style.width=(count?Math.round(linked/count*100):0)+'%';
    const gl=$('getLinks');
    if(linking){
      gl.textContent='停止（第 '+linking.batch+' 批，完成 '+linking.done+' / '+linking.total+'）';gl.disabled=false;
      $('linkStatus').textContent=linking.note||(template?'用已學到的格式分批取得，每批最多 100 件…':'第一批用蝦皮頁面取得，之後會自動接續…');
    }else{
      gl.textContent=links?'自動取得全部推廣連結（'+links+' 件）':'全部都有推廣連結了';gl.disabled=!links||busy;
      $('linkStatus').textContent=links&&count>100?'超過 100 件也沒關係，外掛會自動分批。':'';
    }
  }
  function render(force=false){
    if(!$)return;
    const key=[lastSelection,opened,section,message,busy,version,matches,cardsNow.map(c=>c.record.id).join(',')].join('|');
    if(!force && key===prior)return;
    prior=key;
    const active=L.fields.some(([key])=>rules[key]);
    const total=saved.size,done=[...saved.values()].filter(r=>r.short).length;
    root.querySelector('section').hidden=!opened;
    $('pill').hidden=opened;
    const pill=$('pill');pill.setAttribute('aria-expanded',String(opened));
    pill.classList.toggle('ready',!!storageError);
    $('pillLabel').textContent=storageError?'儲存失敗':busy?'比對中…':'選品助手';
    $('pillMeta').textContent='已選 '+selectionCount+' · 暫存 '+total+(active?' · 符合 '+matches:'');
    $('storage').textContent=storageError?'儲存異常':storageStatus;
    $('storage').classList.toggle('bad',!!storageError);
    $('stSel').textContent=selectionCount;$('stSaved').textContent=total;
    $('stDone').textContent=done;$('stTodo').textContent=total-done;
    $('problem').textContent=storageError;
    for(const b of root.querySelectorAll('[data-tab]')){
      const yes=section===b.dataset.tab;b.classList.toggle('active',yes);$(b.dataset.tab).hidden=!yes;
    }
    $('result').textContent='本頁符合 '+matches+' / '+cardsNow.length+' 件'+(active?'，已套用條件':'');
    $('addAll').textContent='把符合的 '+matches+' 件全部加入暫存';$('addAll').disabled=!matches;
    const armed=clearArmed>Date.now(),cl=$('clearAll');
    cl.classList.toggle('armed',armed);cl.disabled=!total||!!linking;
    cl.textContent=armed?'確定清空 '+total+' 件？'+(unexported()?'有些還沒匯出':'再按一次'):'清空暫存';
    $('exportFoot').hidden=section!=='export';
    for(const b of root.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(section===b.dataset.tab));
    if(section==='list')drawList();
    if(section==='export')drawExport();
  }
  db.init();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();
