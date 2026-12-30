// Shopee keeps its own grid, React cards, checkbox events and batch bar.
// We only drive its existing page buttons, one confirmed page at a time.
function PickerPages(options){
  'use strict';
  const {root,onList,readCards,getCards,initial}=options;
  const $=id=>root.getElementById(id), pref='sp-auto-v1';
  const pager=()=>document.querySelector('.product-offer-list-wrap .PaginationNoTotal__wrap')||document.querySelector('.PaginationNoTotal__wrap');
  const current=()=>Number(pager()?.querySelector('.page-page.active')?.textContent.trim()||1);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const query=()=>document.querySelector('input[placeholder="輸入關鍵字搜尋"]')?.value.trim()||'';
  const modal=()=>[...document.querySelectorAll('iframe[src*="captcha"],[id*="captcha" i],.ant-modal-wrap')].some(e=>e.getClientRects().length>0 && getComputedStyle(e).visibility!=='hidden');
  const loading=()=>document.querySelector('.product-offer-list-wrap .ant-spin-spinning,.product-offer-list-wrap [aria-busy=true]');
  const usable=b=>b&&!b.matches('.disabled,[disabled],[aria-disabled=true]');
  function button(n){
    const p=pager();
    if(!p)return null;
    const arrow=p.querySelector('.page-next');
    if(usable(arrow))return arrow;
    const exact=[...p.querySelectorAll('.page-page')].find(b=>Number(b.textContent)===n);
    return usable(exact)?exact:null;
  }
  const expected=info=>info?.totalCount?Math.ceil(info.totalCount/info.limit):0;
  const turn=n=>document.dispatchEvent(new CustomEvent('sp-native-turn',{detail:n}));
  let active=false,complete=false,ready=false,auto=true,token=0,packet=initial,reason='',timer,requestError=false;
  let manual=false,changes=0,unconfirmed=false;
  let confirmed=0;
  const bar=document.createElement('div');
  bar.id='sp-native-progress';
  bar.setAttribute('aria-live','off');
  const say=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
  function display(){
    const wrap=document.querySelector('.product-offer-list-wrap'),list=document.querySelector('.product-offer-list');
    const host=wrap||list?.parentElement,controls=wrap?.querySelector(':scope > .batch-bar-wrapper');
    if(host && (bar.parentNode!==host || (controls && bar.nextElementSibling!==controls))){
      if(controls)host.insertBefore(bar,controls);
      else if(wrap)wrap.append(bar);
      else list.after(bar);
    }
    const continuous=auto||active;
    document.documentElement.toggleAttribute('data-sp-manual',!continuous);
    const count=getCards().length;
    const page=packet?Math.floor(packet.offset/packet.limit)+1:current();
    if(packet && !loading() && count>=packet.size && (current()===page||!pager()) && packet.rawCount){
      const cards=getCards();
      const last=packet.rows.at(-1)?.id;
      if(!last||cards.some(c=>c.record.id===last))confirmed=page;
    }
    const total=expected(packet)||(complete?confirmed:0);
    const progress='已載入 '+confirmed+'/'+(total||'—')+' 頁';
    bar.hidden=!continuous||(!packet&&!count);
    say(bar,progress);
    const state=active?'正在載入':complete?'已讀到底':reason||(auto?'等待商品':'已關閉自動載入');
    const text=progress+'　'+count+' 件商品　'+state;
    const title=active?'暫停':complete?'載入完成':unconfirmed?'請重新整理':page>1?'繼續載入':'載入全部';
    say($('pageStatus'),text);say($('openGrid'),title);
    $('openGrid').hidden=complete;$('openGrid').disabled=!ready||unconfirmed;
  }
  function stop(msg){
    ++token;clearTimeout(timer);active=false;turn(0);reason=msg;display();
  }
  function check(t){
    if(t!==token)throw Error('已暫停');
    if(!onList()||modal())throw Error('視窗或驗證中斷，請處理後繼續。');
    if(requestError)throw Error('蝦皮未正常回傳商品，請稍後繼續。');
  }
  // Re-read the pager while the site changes its range of numbered links.
  async function awaitButton(t,n){
    for(let i=0;i<32;i++){
      check(t);
      if(!loading()){
        const next=button(n);
        if(next&&current()===n-1)return next;
        if(i>=8 && current()===n-1 && !expected(packet) && pager()?.querySelector('.page-next.disabled,[aria-disabled=true].page-next'))return null;
      }
      await sleep(240);
    }
    const total=expected(packet);
    if(total>=n)throw Error('蝦皮仍有第 '+n+' 頁，分頁按鈕尚未就緒。');
    if(!pager()&&packet?.rawCount<packet?.limit)return null;
    if(pager()&&!button(n)&&pager().querySelector('.page-next.disabled,[aria-disabled=true].page-next'))return null;
    throw Error('尚未確認下一頁，請繼續載入。');
  }
  function preservePosition(){
    const parts=new Set([document.scrollingElement]);
    let e=document.querySelector('.product-offer-list-wrap');
    while(e){if(e.scrollTop>0)parts.add(e);e=e.parentElement;}
    const pos=[...parts].filter(Boolean).map(el=>[el,el.scrollTop]);
    const at=changes;
    return ()=>{if(active&&changes===at)for(const [el,y] of pos)if(el.isConnected && y>0 && el.scrollTop<y-4)el.scrollTop=y;};
  }
  for(const k of ['pointerdown','wheel','touchstart','touchmove','keydown'])document.addEventListener(k,()=>{changes++;},{capture:true,passive:true});
  async function waitForCards(t,n,prior,restore,previousIDs=[]){
    let stable=0;
    for(let i=0;i<80;i++){
      await sleep(210);check(t);restore();
      if(loading()||!packet){stable=0;continue;}
      if(prior && packet===prior && current()===n && i>=5){
        // A previously visited page may come from the site's in-memory cache.
        // Advance only if it already includes every earlier item.
        readCards();
        const shown=new Set(getCards().map(c=>c.record.id));
        if(shown.size>prior.size && previousIDs.length && previousIDs.every(id=>shown.has(id))){
          packet={...prior,offset:(n-1)*prior.limit,merge:true,size:shown.size,rows:[],rawCount:shown.size-prior.size,cached:true};
        }else if(i>=12 && shown.size && previousIDs.some(id=>!shown.has(id))){
          unconfirmed=true;
          throw Error('蝦皮提供的是單頁快取。請重新整理後再搜尋。');
        }
      }
      if(packet===prior||Math.floor(packet.offset/packet.limit)+1!==n){stable=0;continue;}
      if(packet.rawCount===0)return;
      if(current()!==n && pager())continue;
      const count=document.querySelectorAll('.product-offer-list .AffiliateItemCard').length||document.querySelectorAll('.AffiliateItemCard').length;
      if(count<packet.size){stable=0;continue;}
      if(++stable>=2){
        readCards();restore();
        const cards=getCards(),have=new Set(cards.map(c=>c.record.id));
        if(packet.rows.every(r=>have.has(r.id)))return;
      }
    }
    throw Error('第 '+n+' 頁未完整顯示，已保留目前商品。');
  }
  async function run(){
    if(!ready||active||complete||!onList())return;
    clearTimeout(timer);manual=false;
    if(!packet){reason='請在蝦皮重新搜尋，從第 1 頁載入。';display();return;}
    const t=++token;active=true;reason='';requestError=false;display();
    try{
      const start=Math.floor(packet.offset/packet.limit)+1;
      await waitForCards(t,start,null,()=>{});
      while(true){
        check(t);
        const info=packet,n=Math.floor(info.offset/info.limit)+1;
        display();
        if(!info.rawCount || (expected(info)>0&&n>=expected(info))){complete=true;break;}
        if(!info.merge&&info.offset!==0)throw Error('請從第 1 頁重新搜尋以連續載入。');
        if(!expected(info)&&n>1&&!info.rows.length&&!info.cached)throw Error('這頁沒有新商品，請確認分頁後繼續。');
        await sleep(1150);check(t);
        if(info.keyword!==query())throw Error('搜尋詞已改變，等待新結果。');
        const next=await awaitButton(t,n+1);
        if(!next){complete=true;break;}
        check(t);
        const restore=preservePosition(),previousIDs=getCards().map(c=>c.record.id);
        document.addEventListener('scroll',restore,true);
        try{
          turn(info.offset+info.limit);
          next.click();
          restore();
          await waitForCards(t,n+1,info,restore,previousIDs);
        }finally{
          document.removeEventListener('scroll',restore,true);
          if(t===token)turn(0);
        }
      }
    }catch(e){if(t===token)reason=e.message;}
    finally{if(t===token){active=false;turn(0);display();}}
  }
  function queue(){
    clearTimeout(timer);
    if(ready&&auto&&!active&&!manual&&!complete&&packet&&packet.offset===0)timer=setTimeout(run,440);
  }
  function accept(data){
    if(data.type==='list-error'){requestError=true;return;}
    if(data.type!=='list')return;
    if(!data.merge){
      if(active)stop('已切換商品清單');
      complete=false;unconfirmed=false;confirmed=0;
      reason='';requestError=false;
      if(data.offset===0)manual=false;
      else{manual=true;reason='單頁瀏覽中，請從第 1 頁載入。';}
    }
    packet=data;
    display();queue();
  }
  function toggle(){
    if(active){manual=true;stop('已暫停');return;}
    if(packet?.offset&&!packet.merge){
      const first=[...pager()?.querySelectorAll('.page-page')||[]].find(b=>b.textContent.trim()==='1');
      if(first){manual=false;first.click();return;}
    }
    run();
  }
  $('autoCollect').onchange=()=>{
    auto=$('autoCollect').checked;
    chrome.storage.local.set({[pref]:auto}).catch(()=>{});
    if(!auto){manual=true;stop('已關閉自動載入');}
    else{manual=false;if(!complete)run();}
  };
  document.addEventListener('click',e=>{
    if(!e.target.closest)return;
    if(e.target.closest('.PaginationNoTotal__wrap')&&e.isTrusted){
      manual=true;complete=false;stop('單頁瀏覽中');
    }else if(e.target.closest('#batch-bar button,.AffiliateItemCard__getlinkBtn') && active){
      manual=true;stop('已暫停，可繼續載入');
    }else if(e.target.closest('[role=tab],.ant-radio-wrapper,.ant-radio-button-wrapper,.ant-select-dropdown-menu-item')||e.target.textContent?.trim()==='搜尋'){
      if(active)stop('等待新結果');
      manual=false;
    }
  },true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.matches?.('input[placeholder="輸入關鍵字搜尋"]')){
      manual=false;if(active)stop('等待新結果');
    }
  },true);
  (async()=>{
    try{auto=(await chrome.storage.local.get([pref]))[pref]!==false;}catch{}
    ready=true;$('autoCollect').checked=auto;display();queue();
  })();
  return {accept,refresh:display,open:toggle};
}
