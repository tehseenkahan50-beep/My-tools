'use strict';
/* FileFlip tools batch 2 logic. Pure functions, testable in Node. */
function ffPercent(mode,a,b){
  a=parseFloat(a);b=parseFloat(b);
  if(!isFinite(a)||!isFinite(b))return{error:'Enter both numbers.'};
  if(mode==='of')return{result:a/100*b,text:a+'% of '+b+' = '+(a/100*b)};
  if(mode==='is'){if(b===0)return{error:'Second number cannot be zero.'};var p=a/b*100;return{result:p,text:a+' is '+p.toFixed(2)+'% of '+b};}
  if(mode==='change'){if(a===0)return{error:'Starting value cannot be zero.'};var c=(b-a)/Math.abs(a)*100;return{result:c,text:'Change from '+a+' to '+b+' = '+c.toFixed(2)+'% ('+(c>=0?'increase':'decrease')+')'};}
  if(mode==='discount'){if(a<0||b<0||b>100)return{error:'Price must be positive and discount 0–100%.'};var d=a*b/100;return{result:a-d,discount:d,text:'Discount: '+d.toFixed(2)+' · You pay: '+(a-d).toFixed(2)};}
  return{error:'Unknown mode.'};
}
function ffEMI(principal,annualRate,months){
  principal=parseFloat(principal);annualRate=parseFloat(annualRate);months=parseInt(months,10);
  if(!isFinite(principal)||principal<=0)return{error:'Enter a loan amount above zero.'};
  if(!isFinite(annualRate)||annualRate<0)return{error:'Enter an interest rate of 0 or more.'};
  if(!isFinite(months)||months<1||months>600)return{error:'Enter months between 1 and 600.'};
  var r=annualRate/1200,emi=r===0?principal/months:principal*r*Math.pow(1+r,months)/(Math.pow(1+r,months)-1);
  var total=emi*months;return{emi:emi,total:total,interest:total-principal,months:months};
}
var FF_UNITS={
 length:{m:1,km:1000,cm:0.01,mm:0.001,mi:1609.344,yd:0.9144,ft:0.3048,in:0.0254},
 weight:{kg:1,g:0.001,mg:0.000001,t:1000,lb:0.45359237,oz:0.028349523125},
 volume:{l:1,ml:0.001,gal:3.785411784,cup:0.2365882365},
 area:{m2:1,km2:1e6,ft2:0.09290304,acre:4046.8564224,hectare:10000},
 speed:{kmh:1,mph:1.609344,ms:3.6},
 data:{mb:1,kb:0.001,gb:1000,tb:1e6,byte:0.000001}
};
function ffConvert(cat,from,to,val){
  val=parseFloat(val);if(!isFinite(val))return{error:'Enter a number.'};
  if(cat==='temperature'){
    var c=from==='c'?val:from==='f'?(val-32)*5/9:val-273.15;
    var out=to==='c'?c:to==='f'?c*9/5+32:c+273.15;return{result:out};
  }
  var u=FF_UNITS[cat];if(!u||!(from in u)||!(to in u))return{error:'Unknown unit.'};
  return{result:val*u[from]/u[to]};
}
function ffCase(text,mode){
  text=String(text||'');
  switch(mode){
    case 'upper':return text.toUpperCase();
    case 'lower':return text.toLowerCase();
    case 'title':return text.toLowerCase().replace(/(^|[\s\-(\["'])(\S)/g,function(m,p,ch){return p+ch.toUpperCase();});
    case 'sentence':return text.toLowerCase().replace(/(^\s*\S|[.!?]\s+\S)/g,function(m){return m.toUpperCase();});
    case 'capitalize':return text.toLowerCase().replace(/(^|\s)(\S)/g,function(m,p,ch){return p+ch.toUpperCase();});
    case 'alternating':var i=0;return text.split('').map(function(ch){if(/[a-z]/i.test(ch)){return (i++%2===0)?ch.toLowerCase():ch.toUpperCase();}return ch;}).join('');
    case 'inverse':return text.split('').map(function(ch){return ch===ch.toUpperCase()?ch.toLowerCase():ch.toUpperCase();}).join('');
    case 'slug':return text.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
  }
  return text;
}
var FF_TAG_POOL={food:['foodie','foodlover','instafood','yummy','homemade','foodphotography','delicious','recipe'],travel:['travel','wanderlust','travelgram','explore','adventure','vacation','nature','travelphotography'],fitness:['fitness','gym','workout','healthylifestyle','fitfam','training','motivation','health'],business:['business','entrepreneur','marketing','smallbusiness','startup','success','branding','sales'],fashion:['fashion','style','ootd','fashionblogger','outfit','trendy','lookbook'],tech:['technology','tech','ai','innovation','gadgets','software','coding','digital'],pakistan:['pakistan','karachi','lahore','islamabad','pakistani','desi','urdupoetry'],islamic:['islam','quran','islamicquotes','muslim','deen','sunnah','alhamdulillah'],general:['viral','trending','explorepage','reels','fyp','instagood','love','photooftheday']};
function ffHashtags(topic,category,count){
  var words=String(topic||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(function(w){return w.length>2;});
  var tags=[],seen={};
  function add(t){t=t.replace(/[^a-z0-9]/g,'');if(t&&!seen[t]){seen[t]=1;tags.push('#'+t);}}
  if(words.length)add(words.join(''));
  words.forEach(add);
  (FF_TAG_POOL[category]||FF_TAG_POOL.general).forEach(add);
  FF_TAG_POOL.general.forEach(add);
  return tags.slice(0,Math.max(1,Math.min(30,count||15)));
}
function ffInvoice(items,taxPct,discountPct){
  var sub=0,lines=[];
  (items||[]).forEach(function(it){
    var qty=parseFloat(it.qty)||0,price=parseFloat(it.price)||0,amt=qty*price;
    if(it.name||amt){lines.push({name:String(it.name||'Item'),qty:qty,price:price,amount:amt});sub+=amt;}
  });
  var disc=sub*(parseFloat(discountPct)||0)/100,tax=(sub-disc)*(parseFloat(taxPct)||0)/100;
  return{lines:lines,subtotal:sub,discount:disc,tax:tax,total:sub-disc+tax};
}
/* Flood-fill background removal on RGBA array. Removes border-connected pixels
   similar to corner colour within tolerance. Returns count removed. */
function ffRemoveBg(data,w,h,tolerance){
  tolerance=tolerance==null?32:tolerance;
  var corners=[[0,0],[w-1,0],[0,h-1],[w-1,h-1]],ref=[0,0,0];
  corners.forEach(function(c){var i=(c[1]*w+c[0])*4;ref[0]+=data[i]/4;ref[1]+=data[i+1]/4;ref[2]+=data[i+2]/4;});
  var seen=new Uint8Array(w*h),stack=[];
  corners.forEach(function(c){stack.push(c[1]*w+c[0]);});
  var removed=0,tol2=tolerance*tolerance*3;
  while(stack.length){
    var p=stack.pop();if(seen[p])continue;seen[p]=1;
    var i=p*4,dr=data[i]-ref[0],dg=data[i+1]-ref[1],db=data[i+2]-ref[2];
    if(dr*dr+dg*dg+db*db>tol2)continue;
    data[i+3]=0;removed++;
    var x=p%w,y=(p-x)/w;
    if(x>0)stack.push(p-1);if(x<w-1)stack.push(p+1);if(y>0)stack.push(p-w);if(y<h-1)stack.push(p+w);
  }
  return removed;
}
if(typeof module!=='undefined'&&module.exports){module.exports={ffPercent:ffPercent,ffEMI:ffEMI,ffConvert:ffConvert,ffCase:ffCase,ffHashtags:ffHashtags,ffInvoice:ffInvoice,ffRemoveBg:ffRemoveBg,FF_UNITS:FF_UNITS};}
