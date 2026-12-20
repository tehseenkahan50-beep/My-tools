'use strict';
/* FileFlip tools batch 4 logic. Pure functions, testable in Node. */
function ffParseDate(s){ if(!s) return null; var p=String(s).split('-'); if(p.length!==3) return null;
  var d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));
  if(isNaN(d)||d.getUTCFullYear()!==+p[0]||d.getUTCMonth()!==+p[1]-1||d.getUTCDate()!==+p[2]) return null; return d; }
function ffFmtDate(d){ return d.toISOString().slice(0,10); }
function ffDateDiff(a,b){ var d1=ffParseDate(a),d2=ffParseDate(b);
  if(!d1||!d2) return {error:'Pick both dates.'};
  var days=Math.round((d2-d1)/86400000);
  return {days:days,absDays:Math.abs(days),weeks:Math.floor(Math.abs(days)/7),remDays:Math.abs(days)%7,
    text:Math.abs(days)+' days ('+Math.floor(Math.abs(days)/7)+' weeks, '+(Math.abs(days)%7)+' days)'+(days<0?' — second date is earlier':'')}; }
function ffAddDays(a,n){ var d=ffParseDate(a); n=parseInt(n,10);
  if(!d) return {error:'Pick a date.'}; if(!isFinite(n)||Math.abs(n)>365000) return {error:'Enter number of days (within 365000).'};
  var r=new Date(d.getTime()+n*86400000); return {date:ffFmtDate(r),text:ffFmtDate(r)}; }
function ffAgeParts(dob,asOf){ var d=ffParseDate(dob),t=asOf?ffParseDate(asOf):new Date();
  if(!d) return {error:'Pick your date of birth.'}; if(!t||isNaN(t)) return {error:'Pick a valid date.'};
  var today=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth(),t.getUTCDate()));
  if(d>today) return {error:'Date of birth cannot be in the future.'};
  var y=today.getUTCFullYear()-d.getUTCFullYear(),m=today.getUTCMonth()-d.getUTCMonth(),day=today.getUTCDate()-d.getUTCDate();
  if(day<0){ m--; var anchor=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+y*12+m,1));
    var dim=new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth()+1,0)).getUTCDate();
    anchor=new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth(),Math.min(d.getUTCDate(),dim)));
    day=Math.round((today-anchor)/86400000); }
  if(m<0){ y--; m+=12; }
  var totalDays=Math.round((today-d)/86400000);
  var eighteenth=new Date(Date.UTC(d.getUTCFullYear()+18,d.getUTCMonth(),d.getUTCDate()));
  var daysTo18=Math.round((eighteenth-today)/86400000);
  return {years:y,months:m,days:day,totalDays:totalDays,is18:y>=18,daysTo18:daysTo18,eighteenth:ffFmtDate(eighteenth)}; }
/* Pakistan salaried income tax slabs (annual), FY2026-27 / Tax Year 2027, Finance Act 2026 effective 1 July 2026. Estimate only — verify current FBR slabs. */
var FF_PK_SLABS=[ /* [upperLimit, fixedTax, rateOverLower, lowerLimit] */
 [600000,0,0,0],[1200000,0,0.01,600000],[2200000,6000,0.11,1200000],
 [3200000,116000,0.20,2200000],[4100000,316000,0.25,3200000],[5600000,541000,0.29,4100000],
 [7000000,976000,0.32,5600000],[Infinity,1424000,0.35,7000000]];
function ffPkTaxAnnual(annual){ annual=parseFloat(annual);
  if(!isFinite(annual)||annual<0) return {error:'Enter a salary of 0 or more.'};
  for(var i=0;i<FF_PK_SLABS.length;i++){ var s=FF_PK_SLABS[i];
    if(annual<=s[0]) return {tax:s[1]+(annual-s[3])*s[2],slab:i+1}; }
  return {tax:0,slab:1}; }
function ffSalaryPK(monthlyGross,otherDeductions){
  if(monthlyGross===''||monthlyGross==null) return {error:'Enter your monthly gross salary.'};
  monthlyGross=parseFloat(monthlyGross);
  otherDeductions=(otherDeductions===''||otherDeductions==null)?0:parseFloat(otherDeductions);
  if(!isFinite(monthlyGross)||monthlyGross<0) return {error:'Enter a gross salary of 0 or more.'};
  if(!isFinite(otherDeductions)||otherDeductions<0) return {error:'Deductions cannot be negative.'};
  var annual=monthlyGross*12, t=ffPkTaxAnnual(annual);
  var monthlyTax=t.tax/12, net=monthlyGross-monthlyTax-otherDeductions;
  if(net<0) return {error:'Total deductions (tax Rs '+Math.round(monthlyTax).toLocaleString('en-US')+' + other Rs '+Math.round(otherDeductions).toLocaleString('en-US')+') are more than your gross salary. Take-home cannot be negative — check the deduction amount.'};
  return {annual:annual,annualTax:t.tax,monthlyTax:monthlyTax,net:net,slab:t.slab,
    effectiveRate:annual?t.tax/annual*100:0}; }
function ffDedupe(text,opts){ opts=opts||{};
  if(!String(text||'')) return {text:'',kept:0,removed:0,total:0};
  var lines=String(text||'').split(/\r?\n/), seen={}, out=[], removed=0;
  lines.forEach(function(line){ var v=opts.trim?line.trim():line;
    if(opts.removeEmpty&&v.trim()===''){ removed++; return; }
    var key=opts.caseInsensitive?v.toLowerCase():v;
    if(seen[key]){ removed++; return; } seen[key]=1; out.push(v); });
  if(opts.sort) out.sort(function(a,b){return a.toLowerCase()<b.toLowerCase()?-1:1;});
  return {text:out.join('\n'),kept:out.length,removed:removed,total:lines.length}; }
function ffSlug(text){ return String(text||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').replace(/-{2,}/g,'-'); }
function ffSlugs(text){ return String(text||'').split(/\r?\n/).map(function(l){return ffSlug(l);}).filter(Boolean); }
function ffMetaTags(o){ o=o||{}; function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');}
  var title=(o.title||'').trim(), desc=(o.description||'').trim(), url=(o.url||'').trim(),
      img=(o.image||'').trim(), author=(o.author||'').trim(), kw=(o.keywords||'').trim();
  if(!title) return {error:'Enter a page title.'};
  if(url&&!/^https?:\/\//i.test(url)) return {error:'Canonical URL must start with http:// or https://'};
  if(img&&!/^https?:\/\//i.test(img)) return {error:'Image URL must start with http:// or https://'};
  var lines=['<meta charset="utf-8">','<title>'+esc(title)+'</title>'];
  if(desc) lines.push('<meta name="description" content="'+esc(desc)+'">');
  if(kw) lines.push('<meta name="keywords" content="'+esc(kw)+'">');
  if(author) lines.push('<meta name="author" content="'+esc(author)+'">');
  lines.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  if(url) lines.push('<link rel="canonical" href="'+esc(url)+'">');
  lines.push('<meta property="og:title" content="'+esc(title)+'">');
  if(desc) lines.push('<meta property="og:description" content="'+esc(desc)+'">');
  lines.push('<meta property="og:type" content="website">');
  if(url) lines.push('<meta property="og:url" content="'+esc(url)+'">');
  if(img) lines.push('<meta property="og:image" content="'+esc(img)+'">');
  lines.push('<meta name="twitter:card" content="'+(img?'summary_large_image':'summary')+'">');
  lines.push('<meta name="twitter:title" content="'+esc(title)+'">');
  if(desc) lines.push('<meta name="twitter:description" content="'+esc(desc)+'">');
  if(img) lines.push('<meta name="twitter:image" content="'+esc(img)+'">');
  var warn=[]; if(title.length>60) warn.push('Title is '+title.length+' characters (60 or less is safer for Google).');
  if(desc&&desc.length>160) warn.push('Description is '+desc.length+' characters (160 or less is safer).');
  if(!desc) warn.push('No description — Google may pick its own text.');
  return {code:lines.join('\n'),warnings:warn,titleLen:title.length,descLen:desc.length}; }
function ffMenuText(shop,itemsText){ shop=String(shop||'').trim()||'Menu';
  var items=[]; String(itemsText||'').split(/\r?\n/).forEach(function(l){ l=l.trim(); if(!l) return;
    var m=l.match(/^(.*?)[\s:,-]+(Rs\.?|PKR)?\s*([\d,]+(?:\.\d+)?)$/i);
    if(m) items.push({name:m[1].trim(),price:parseFloat(m[3].replace(/,/g,''))});
    else items.push({name:l,price:null}); });
  if(!items.length) return {error:'Add at least one menu item, one per line.'};
  var text=shop+'\n'+items.map(function(i){return i.name+(i.price!=null?' — Rs '+i.price:'');}).join('\n');
  return {items:items,text:text,chars:text.length}; }
function ffReceipt(items,paid,taxPct){ var subtotal=0,rows=[],err=null;
  (items||[]).forEach(function(i){ if(err)return;
    var name=String(i.name||'').trim();
    var qtyRaw=String(i.qty==null?'':i.qty).trim(),priceRaw=String(i.price==null?'':i.price).trim();
    if(!name&&!priceRaw)return;
    if(!name){err='Give every receipt item a name.';return;}
    var qty=parseFloat(qtyRaw), price=parseFloat(priceRaw);
    if(!isFinite(qty)||qty<=0){err='Quantity for "'+name+'" must be above zero.';return;}
    if(!isFinite(price)||price<0){err='Price for "'+name+'" cannot be negative.';return;}
    rows.push({name:name,qty:qty,price:price,amount:qty*price}); subtotal+=qty*price; });
  if(err) return {error:err};
  if(!rows.length) return {error:'Add at least one item with quantity and price.'};
  taxPct=(taxPct===''||taxPct==null)?0:parseFloat(taxPct);
  if(!isFinite(taxPct)||taxPct<0||taxPct>100) return {error:'Tax must be between 0 and 100 percent.'};
  var tax=subtotal*taxPct/100, total=subtotal+tax;
  if(!isFinite(total)||total<0) return {error:'Receipt total cannot be negative.'};
  var change=null,unpaid=null;
  if(paid!==''&&paid!=null){ paid=parseFloat(paid);
    if(!isFinite(paid)||paid<0) return {error:'Amount paid cannot be negative.'};
    change=paid-total; if(change<0){unpaid=-change;change=null;} }
  return {rows:rows,subtotal:subtotal,tax:tax,total:total,change:change,unpaid:unpaid}; }
/* Currency: rates are PKR per 1 unit, editable examples — NOT live rates. */
var FF_RATES_EXAMPLE={PKR:1,USD:280,EUR:300,GBP:355,SAR:74.5,AED:76,CNY:38.5,INR:3.3};
function ffCurrency(amount,from,to,rates){ amount=parseFloat(amount); rates=rates||FF_RATES_EXAMPLE;
  if(!isFinite(amount)||amount<0) return {error:'Enter an amount of 0 or more.'};
  var rf=parseFloat(rates[from]), rt=parseFloat(rates[to]);
  if(!isFinite(rf)||rf<=0||!isFinite(rt)||rt<=0) return {error:'Enter valid exchange rates above zero.'};
  var result=amount*rf/rt;
  if(!isFinite(result)) return {error:'That amount is too large to calculate.'};
  return {result:result,rate:rf/rt,text:amount+' '+from+' = '+result.toLocaleString('en-US',{maximumFractionDigits:2})+' '+to}; }
if(typeof module!=='undefined'&&module.exports){ module.exports={ffDateDiff:ffDateDiff,ffAddDays:ffAddDays,ffAgeParts:ffAgeParts,
 ffPkTaxAnnual:ffPkTaxAnnual,ffSalaryPK:ffSalaryPK,ffDedupe:ffDedupe,ffSlug:ffSlug,ffSlugs:ffSlugs,ffMetaTags:ffMetaTags,
 ffMenuText:ffMenuText,ffReceipt:ffReceipt,ffCurrency:ffCurrency,FF_RATES_EXAMPLE:FF_RATES_EXAMPLE}; }
