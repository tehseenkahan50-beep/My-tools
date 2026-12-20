'use strict';
/* FileFlip tools batch 7 logic. Pure functions, testable in Node. */
function ffNum(v){ v=parseFloat(v); return isFinite(v)?v:null; }
function ffRound2(n){ return Math.round(n*100)/100; }

/* 1 Profit margin */
function ffProfitMargin(cost,price,qty){ cost=ffNum(cost); price=ffNum(price); qty=ffNum(qty);
  if(cost===null||cost<0) return {error:'Enter a cost price of 0 or more.'};
  if(price===null||price<=0) return {error:'Enter a selling price above 0.'};
  if(qty===null||qty<=0) qty=1;
  var profitEach=price-cost, margin=profitEach/price*100,
      markup=cost>0?profitEach/cost*100:null;
  return {profitEach:ffRound2(profitEach),margin:ffRound2(margin),
    markup:markup===null?null:ffRound2(markup),qty:qty,
    revenue:ffRound2(price*qty),totalCost:ffRound2(cost*qty),
    totalProfit:ffRound2(profitEach*qty)}; }
function ffPriceForMargin(cost,marginPct){ cost=ffNum(cost); marginPct=ffNum(marginPct);
  if(cost===null||cost<0) return {error:'Enter a cost price of 0 or more.'};
  if(marginPct===null||marginPct<0||marginPct>=100) return {error:'Margin must be 0% or more and below 100%.'};
  return {price:ffRound2(cost/(1-marginPct/100))}; }

/* 2 Time calculator */
function ffParseTime(s){ var m=String(s||'').trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?$/);
  if(!m) return null; var h=+m[1],min=+m[2],sec=+(m[3]||0);
  if(min>59||sec>59) return null;
  if(m[4]){ if(h<1||h>12) return null; var pm=/pm/i.test(m[4]);
    if(pm&&h!==12)h+=12; if(!pm&&h===12)h=0; }
  else if(h>23) return null;
  return h*3600+min*60+sec; }
function ffFmtClock(totalSec){ var day=Math.floor(totalSec/86400);
  var s=((totalSec%86400)+86400)%86400;
  var h=Math.floor(s/3600),min=Math.floor(s%3600/60),sec=s%60;
  function p(n){return (n<10?'0':'')+n;}
  var h12=h%12===0?12:h%12;
  return {time24:p(h)+':'+p(min)+(sec?':'+p(sec):''),
    time12:h12+':'+p(min)+(sec?':'+p(sec):'')+' '+(h<12?'AM':'PM'),
    dayOffset:day}; }
function ffTimeAdd(start,hours,minutes,seconds,sign){ var t=ffParseTime(start);
  if(t===null) return {error:'Enter a valid start time, for example 09:30 or 2:45 PM.'};
  hours=ffNum(hours)||0; minutes=ffNum(minutes)||0; seconds=ffNum(seconds)||0;
  if(hours<0||minutes<0||seconds<0) return {error:'Duration cannot be negative — use Subtract instead.'};
  var dur=hours*3600+minutes*60+seconds;
  if(dur===0) return {error:'Enter a duration to add or subtract.'};
  var r=ffFmtClock(t+(sign<0?-dur:dur));
  r.durationText=ffDurationText(dur); return r; }
function ffDurationText(sec){ sec=Math.round(Math.abs(sec));
  var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60,parts=[];
  if(h)parts.push(h+' hour'+(h>1?'s':'')); if(m)parts.push(m+' minute'+(m>1?'s':''));
  if(s||!parts.length)parts.push(s+' second'+(s!==1?'s':''));
  return parts.join(', '); }
function ffTimeDiff(a,b){ var t1=ffParseTime(a),t2=ffParseTime(b);
  if(t1===null||t2===null) return {error:'Enter both times, for example 09:00 and 17:30.'};
  var diff=t2-t1, overnight=false;
  if(diff<0){ diff+=86400; overnight=true; }
  return {seconds:diff,minutes:ffRound2(diff/60),hours:ffRound2(diff/3600),
    text:ffDurationText(diff),overnight:overnight}; }

/* 3 Fuel cost */
function ffFuelCost(distanceKm,avgKmPerLitre,pricePerLitre,people){
  distanceKm=ffNum(distanceKm); avgKmPerLitre=ffNum(avgKmPerLitre);
  pricePerLitre=ffNum(pricePerLitre); people=ffNum(people);
  if(distanceKm===null||distanceKm<=0) return {error:'Enter the trip distance in km.'};
  if(avgKmPerLitre===null||avgKmPerLitre<=0) return {error:'Enter your vehicle average in km per litre.'};
  if(pricePerLitre===null||pricePerLitre<0) return {error:'Enter the fuel price per litre.'};
  if(people===null||people<1) people=1; people=Math.floor(people);
  var litres=distanceKm/avgKmPerLitre, cost=litres*pricePerLitre;
  return {litres:ffRound2(litres),cost:ffRound2(cost),
    costPerKm:ffRound2(cost/distanceKm),people:people,
    perPerson:ffRound2(cost/people),
    roundTripCost:ffRound2(cost*2),roundTripLitres:ffRound2(litres*2)}; }

/* 4 Electricity bill Pakistan — non-protected residential A-1 estimate, S.R.O. 279(I)/2026 (Feb 2026): every unit is charged at the landing-slab rate. Verify with your DISCO bill. */
var FF_ELEC_SLABS=[ /* [upperUnits, approxRsPerUnit] non-protected residential estimate */
  [100,22.44],[200,28.91],[300,33.10],[400,36.46],
  [500,38.95],[600,40.22],[700,41.85],[Infinity,47.20]];
function ffElectricityBillPK(units,opts){ opts=opts||{}; units=ffNum(units);
  if(units===null||units<0) return {error:'Enter units used (kWh) from your meter or bill.'};
  var fixed=ffNum(opts.fixedCharges); if(fixed===null||fixed<0)fixed=0;
  var taxPct=ffNum(opts.taxPct); if(taxPct===null||taxPct<0)taxPct=0;
  if(taxPct>100) return {error:'Tax percentage looks too high — check it.'};
  var prev=0,energy=0,breakdown=[];
  for(var i=0;i<FF_ELEC_SLABS.length;i++){
    var cap=FF_ELEC_SLABS[i][0],rate=FF_ELEC_SLABS[i][1];
    if(units<=cap){ if(units>0){ breakdown.push({from:prev+1,to:cap===Infinity?'+':cap,
      units:ffRound2(units),rate:rate,amount:ffRound2(units*rate)});
      energy=units*rate; } break; }
    prev=cap; }
  var tax=(energy+fixed)*taxPct/100,total=energy+fixed+tax;
  return {units:units,energyCharges:ffRound2(energy),fixedCharges:ffRound2(fixed),
    tax:ffRound2(tax),total:ffRound2(total),
    avgPerUnit:units>0?ffRound2(total/units):0,breakdown:breakdown}; }

/* 5 Paraphrasing — rule-based synonym swaps. NOT AI. */
var FF_SYNONYMS={important:'significant',big:'large',small:'compact',fast:'quick',
  good:'great',bad:'poor',happy:'glad',sad:'unhappy',help:'assist',show:'display',
  use:'utilise',make:'create',get:'obtain',buy:'purchase',start:'begin',end:'finish',
  need:'require',want:'wish',like:'enjoy',many:'numerous',often:'frequently',
  always:'consistently',also:'additionally',but:'however',so:'therefore',
  because:'since',about:'regarding',very:'extremely',really:'truly',just:'simply',
  new:'fresh',old:'aged',easy:'simple',hard:'difficult',strong:'powerful',
  free:'complimentary',online:'on the internet',people:'individuals',
  thing:'item',things:'items',way:'method',ways:'methods',part:'portion',
  place:'location',work:'effort',idea:'concept',result:'outcome',change:'adjust',
  keep:'maintain',give:'provide',take:'accept',find:'discover',tell:'inform',
  ask:'inquire',try:'attempt',learn:'study',teach:'instruct',build:'construct',
  grow:'expand',save:'preserve',spend:'invest',check:'verify',choose:'select',
  first:'initial',last:'final',next:'following',same:'identical',different:'distinct',
  beautiful:'lovely',amazing:'remarkable',best:'finest',better:'improved'};
function ffParaphrase(text){ text=String(text||'').trim();
  if(!text) return {error:'Paste some English text first.'};
  var changed=0;
  var out=text.replace(/[A-Za-z]+/g,function(w){
    var lower=w.toLowerCase(),syn=FF_SYNONYMS[lower];
    if(!syn) return w; changed++;
    if(w===w.toUpperCase()&&w.length>1) return syn.toUpperCase();
    if(w[0]===w[0].toUpperCase()) return syn[0].toUpperCase()+syn.slice(1);
    return syn; });
  out=out.replace(/\b(a|A) ([aeiouAEIOU])/g,'$1n $2').replace(/\b(an|An) ([bcdfgjklmnpqrstvwxyzBCDFGJKLMNPQRSTVWXYZ])/g,function(m,a,c){return (a==='An'?'A':'a')+' '+c;});
  return {text:out,changed:changed,
    words:text.split(/\s+/).filter(Boolean).length}; }

/* 6 Grammar checker — basic rules only. */
function ffGrammarCheck(text){ text=String(text||'');
  if(!text.trim()) return {error:'Paste some English text first.'};
  var issues=[],fixed=text;
  function rule(re,msg,repl){ var m=fixed.match(re);
    if(m){ issues.push({issue:msg,found:m[0].trim()||m[0]}); fixed=fixed.replace(re,repl); } }
  rule(/ {2,}/g,'Double space',' ');
  rule(/\s+([,.!?;:])/g,'Space before punctuation','$1');
  rule(/\b(\w+)(\s+\1\b)+/gi,'Repeated word','$1');
  rule(/\bi\b/g,'"I" should be capital','I');
  rule(/\b(he|she|it) don't\b/gi,'Use "doesn\'t" with he/she/it','$1 doesn\'t');
  rule(/\b(i|we|they|you) doesn't\b/gi,'Use "don\'t" with I/we/they/you','$1 don\'t');
  rule(/\ba ([aeiouAEIOU]\w*)/g,'Use "an" before a vowel sound','an $1');
  rule(/\ban ([bcdfgjklmnpqrstvwxyzBCDFGJKLMNPQRSTVWXYZ]\w*)/g,'Use "a" before a consonant sound','a $1');
  rule(/([.!?]\s+)([a-z])/g,'Capital letter after full stop',function(m,p,c){return p+c.toUpperCase();});
  if(/^[a-z]/.test(fixed.trim())){ issues.push({issue:'Sentence should start with a capital letter',found:fixed.trim().slice(0,20)});
    fixed=fixed.replace(/^(\s*)([a-z])/,function(m,p,c){return p+c.toUpperCase();}); }
  if(!/[.!?]["')\]]?\s*$/.test(fixed.trim()))
    issues.push({issue:'Text may need ending punctuation (. ! or ?)',found:fixed.trim().slice(-20)});
  rule(/([.!?])\1+/g,'Repeated punctuation','$1');
  return {issues:issues,fixed:fixed,count:issues.length}; }

/* 7 Character counter */
function ffCharCount(text){ text=String(text||'');
  var words=text.trim()?text.trim().split(/\s+/).length:0;
  var sentences=(text.match(/[.!?]+(?=\s|$)/g)||[]).length;
  var lines=text?text.split(/\r\n|\r|\n/).length:0;
  var paras=text.trim()?text.trim().split(/\n\s*\n/).filter(function(p){return p.trim();}).length:0;
  return {chars:text.length,charsNoSpaces:text.replace(/\s/g,'').length,
    words:words,sentences:sentences,lines:lines,paragraphs:paras,
    readingMinutes:ffRound2(words/200),speakingMinutes:ffRound2(words/130)}; }

/* 8 Lorem ipsum */
var FF_LOREM_WORDS=('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');
function ffLorem(count,unit,seed){ count=Math.floor(ffNum(count)||0);
  if(count<1||count>1000) return {error:'Enter a count between 1 and 1000.'};
  var s=(seed===undefined?42:seed)>>>0;
  function rnd(){ s=(s*1664525+1013904223)>>>0; return s/4294967296; }
  function word(){ return FF_LOREM_WORDS[Math.floor(rnd()*FF_LOREM_WORDS.length)]; }
  function sentence(){ var n=6+Math.floor(rnd()*9),w=[];
    for(var i=0;i<n;i++)w.push(word());
    var t=w.join(' '); return t[0].toUpperCase()+t.slice(1)+'.'; }
  function paragraph(){ var n=3+Math.floor(rnd()*4),arr=[];
    for(var i=0;i<n;i++)arr.push(sentence()); return arr.join(' '); }
  var text;
  if(unit==='words'){ var w=[]; for(var i=0;i<count;i++)w.push(word());
    text=w.join(' '); text=text[0].toUpperCase()+text.slice(1)+'.'; }
  else if(unit==='sentences'){ var a=[]; for(var j=0;j<count;j++)a.push(sentence()); text=a.join(' '); }
  else { var p=[]; for(var k=0;k<count;k++)p.push(paragraph()); text=p.join('\n\n'); }
  if(!/^Lorem ipsum/.test(text)) text='Lorem ipsum dolor sit amet. '+text;
  return {text:text,words:text.split(/\s+/).filter(Boolean).length}; }

/* 9 JSON formatter */
function ffJsonStats(v,depth){ var stats={keys:0,arrays:0,objects:0,maxDepth:depth};
  if(Array.isArray(v)){ stats.arrays++; v.forEach(function(x){
    var s=ffJsonStats(x,depth+1); stats.keys+=s.keys;stats.arrays+=s.arrays;
    stats.objects+=s.objects;stats.maxDepth=Math.max(stats.maxDepth,s.maxDepth); }); }
  else if(v&&typeof v==='object'){ stats.objects++;
    Object.keys(v).forEach(function(k){ stats.keys++;
      var s=ffJsonStats(v[k],depth+1); stats.keys+=s.keys;stats.arrays+=s.arrays;
      stats.objects+=s.objects;stats.maxDepth=Math.max(stats.maxDepth,s.maxDepth); }); }
  return stats; }
function ffJsonFormat(text,indent){ text=String(text||'').trim();
  if(!text) return {error:'Paste JSON first.'};
  indent=indent==='tab'?'\t':Math.min(8,Math.max(0,parseInt(indent,10)||2));
  try{ var v=JSON.parse(text);
    return {text:JSON.stringify(v,null,indent),stats:ffJsonStats(v,1),valid:true};
  }catch(e){ return {error:'Invalid JSON: '+e.message,valid:false}; } }
function ffJsonMinify(text){ text=String(text||'').trim();
  if(!text) return {error:'Paste JSON first.'};
  try{ var v=JSON.parse(text); var out=JSON.stringify(v);
    return {text:out,valid:true,saved:text.length-out.length};
  }catch(e){ return {error:'Invalid JSON: '+e.message,valid:false}; } }

/* 10 Base64 (Unicode safe) */
function ffB64Encode(text,urlSafe){ text=String(text||'');
  if(!text) return {error:'Type or paste text first.'};
  var b64;
  if(typeof Buffer!=='undefined') b64=Buffer.from(text,'utf8').toString('base64');
  else { var bytes=new TextEncoder().encode(text),bin='';
    bytes.forEach(function(b){bin+=String.fromCharCode(b);}); b64=btoa(bin); }
  if(urlSafe) b64=b64.replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return {text:b64,length:b64.length}; }
function ffB64Decode(text){ text=String(text||'').trim().replace(/\s+/g,'');
  if(!text) return {error:'Paste Base64 text first.'};
  if(!/^[A-Za-z0-9+/=_-]+$/.test(text)) return {error:'That does not look like Base64 — check for extra characters.'};
  var norm=text.replace(/-/g,'+').replace(/_/g,'/');
  while(norm.length%4) norm+='=';
  try{ var out;
    if(typeof Buffer!=='undefined') out=Buffer.from(norm,'base64').toString('utf8');
    else { var bin=atob(norm),bytes=new Uint8Array(bin.length);
      for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
      out=new TextDecoder('utf-8',{fatal:true}).decode(bytes); }
    return {text:out,length:out.length};
  }catch(e){ return {error:'Could not decode — the Base64 may be damaged or not UTF-8 text.'}; } }

if(typeof module!=='undefined'&&module.exports){ module.exports={
  ffProfitMargin:ffProfitMargin,ffPriceForMargin:ffPriceForMargin,
  ffParseTime:ffParseTime,ffTimeAdd:ffTimeAdd,ffTimeDiff:ffTimeDiff,ffDurationText:ffDurationText,
  ffFuelCost:ffFuelCost,ffElectricityBillPK:ffElectricityBillPK,FF_ELEC_SLABS:FF_ELEC_SLABS,
  ffParaphrase:ffParaphrase,ffGrammarCheck:ffGrammarCheck,ffCharCount:ffCharCount,
  ffLorem:ffLorem,ffJsonFormat:ffJsonFormat,ffJsonMinify:ffJsonMinify,
  ffB64Encode:ffB64Encode,ffB64Decode:ffB64Decode}; }
