const PickerCSV = (() => {
  'use strict';
  const fields = '搜尋關鍵詞,排名,商品編號,商品名稱,商品價格,月銷量,估算月銷金額,商店名稱,分潤率,商品圖片,商品連結,推廣連結'.split(',');
  const standard = '商品編號,商品名稱,商品價格,銷售量,商店名稱,分潤率,推廣分潤,商品連結,推廣連結'.split(',');
  function parse(text) {
    const lines = [];
    let row = [], cell = '', quoted = false;
    text = text.replace(/^\uFEFF/, '');
    for (let n=0; n<text.length; n++) {
      const c = text[n];
      if (c === '"') {
        if (quoted && text[n+1] === '"') {cell += '"'; n++;}
        else if (quoted || !cell) quoted = !quoted;
        else cell += c;
      } else if (!quoted && c === ',') {row.push(cell); cell = '';}
      else if (!quoted && (c === '\r' || c === '\n')) {
        row.push(cell);
        if (row.some(s=>s.trim())) lines.push(row);
        row = []; cell = '';
        if (c === '\r' && text[n+1] === '\n') n++;
      } else cell += c;
    }
    if (quoted) throw Error('CSV 的引號未結束，請使用原始下載檔。');
    if (row.length || cell) lines.push([...row,cell]);
    return lines;
  }
  function official(text) {
    const [header,...lines] = parse(text);
    const h = header?.map(x=>x.trim());
    if (!h || !standard.every(k=>h.includes(k)) || !lines.length)
      throw Error('請選擇蝦皮「批量商品連結」原始 CSV。');
    return lines.map((row,n)=>{
      if (row.length !== h.length) throw Error('第 '+(n+2)+' 列欄位數異常，請重新下載。');
      const item = Object.fromEntries(h.map((k,i)=>[k,k==='商品名稱'||k==='商店名稱'?row[i]:row[i].trim()]));
      if (!/^\d+$/.test(item.商品編號)) throw Error('第 '+(n+2)+' 列商品編號有誤。');
      const pid = item.商品連結.match(/\/product\/\d+\/(\d+)(?:[/?#]|$)/)?.[1];
      if (pid && pid !== item.商品編號) throw Error('第 '+(n+2)+' 列商品連結與編號不符。');
      return item;
    });
  }
  const numeric = value => value != null && /^\d+(?:\.\d+)?$/.test(String(value)) && Number.isFinite(+value) ? +value : null;
  function units(s) {
    const m = String(s??'').replace(/[,\s$+]/g,'').match(/^(\d+(?:\.\d+)?)(千|萬|億|k|m)?$/i);
    if (!m) return null;
    return Math.round(+m[1]*({千:1000,萬:10000,億:1e8,k:1000,m:1e6}[m[2]?.toLowerCase()]||1)*1e5)/1e5;
  }
  function image(s) {
    const id=String(s||'').match(/^(?:https:\/\/[a-z0-9.-]+\.susercontent\.com\/(?:file\/)?)?([a-z0-9_-]+)(?:\.(?:webp|jpe?g|png))?(?:[?#].*)?$/i)?.[1];
    return id ? 'https://down-tw.img.susercontent.com/file/'+id : '';
  }
  function normalize(r,keyword) {
    const price=numeric(r.price);
    return {id:r.id,shopid:r.shopid||undefined,keyword,price:price==null?null:price/100000,image:image(r.image),
      name:r.name,rate:r.rate,shop:r.shop,product:r.product,total:numeric(r.total),sold:numeric(r.sold)};
  }
  const multiply = (a,b) => a==null || b==null ? null : Math.round(a*b*1e5)/1e5;
  function join(items,cache) {
    return items.map(x=>{
      const id=x.商品編號, r=cache.get(id)||{};
      return {id,keyword:r.keyword||'',position:r.position,price:r.price??units(x.商品價格),
        total:r.total??units(x.銷售量),sold:r.sold??null,image:r.image||'',
        name:x.商品名稱||r.name,shop:x.商店名稱||r.shop,rate:x.分潤率||r.rate,
        product:x.商品連結||r.product,short:x.推廣連結,commission:x.推廣分潤,
        originalPrice:x.商品價格,originalSales:x.銷售量};
    });
  }
  function table(data,{mode='official'}={}) {
    if(mode==='full'){
      return [fields,...data.map((r,i)=>[r.keyword,i+1,r.id,r.name,r.price,r.sold,
        multiply(r.price,r.sold),r.shop,r.rate,r.image,r.product,r.short])];
    }
    return [standard,...data.map(r=>[r.id,r.name,r.originalPrice??r.price,r.originalSales??r.total,
      r.shop,r.rate,r.commission,r.product,r.short])];
  }
  function encode(rows) {
    function safe(value) {
      let s=String(value??'');
      if (/^[\s\uFEFF]*[=+\-@＝＋－＠]/.test(s)||/^[\r\n\t]/.test(s)) s="'"+s;
      return '"'+s.replace(/"/g,'""')+'"';
    }
    return '\uFEFF'+rows.map(row=>row.map(safe).join(',')).join('\r\n')+'\r\n';
  }
  // Shopee may answer with a relative address ("/api/v3/...") or an absolute one.
  // Resolve against the affiliate site and accept only its own CSV downloads.
  function resolveURL(raw) {
    try {
      const u=new URL(String(raw||''),'https://affiliate.shopee.tw/');
      const ok=u.origin==='https://affiliate.shopee.tw' && !u.username && !u.password &&
        /^\/api\/v\d+\/offer\/csv\/[^?#]+\.csv$/i.test(u.pathname) && !/%2f|%5c|\.\./i.test(u.pathname);
      return ok ? u.href : null;
    } catch {return null;}
  }
  const validURL=raw=>!!resolveURL(raw);
  return {parse,official,units,image,normalize,join,table,encode,validURL,resolveURL};
})();
if (typeof module !== 'undefined' && module.exports) module.exports=PickerCSV;
