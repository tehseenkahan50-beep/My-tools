'use strict';
/* FileFlip batch 3 pure logic. Local only. */
function ffParseRanges(str,total){
  if(!str||!String(str).trim()) return {error:'Enter page numbers, e.g. 1-3,5'};
  var out=[],seen={};
  var parts=String(str).split(',');
  for(var i=0;i<parts.length;i++){
    var p=parts[i].trim(); if(!p) continue;
    var m=p.match(/^(\d+)\s*-\s*(\d+)$/), single=p.match(/^(\d+)$/);
    if(m){var a=+m[1],b=+m[2]; if(a>b){var t=a;a=b;b=t;}
      for(var n=a;n<=b;n++){ if(n<1||n>total) return {error:'Page '+n+' is outside 1-'+total}; if(!seen[n]){seen[n]=1;out.push(n);} }}
    else if(single){var s=+single[1]; if(s<1||s>total) return {error:'Page '+s+' is outside 1-'+total}; if(!seen[s]){seen[s]=1;out.push(s);}}
    else return {error:'Cannot understand "'+p+'". Use 1-3,5'};
  }
  if(!out.length) return {error:'No pages selected.'};
  return {pages:out};
}
function ffBMI(weightKg,heightCm){
  var w=parseFloat(weightKg),h=parseFloat(heightCm);
  if(!isFinite(w)||!isFinite(h)||!(w>0)||!(h>0)) return {error:'Enter weight and height.'};
  if(w<10||w>500||h<50||h>280) return {error:'Check the numbers — they look unrealistic.'};
  var m=h/100,bmi=w/(m*m);
  bmi=Math.round(bmi*10)/10; var cat=bmi<18.5?'Underweight':bmi<25?'Healthy weight':bmi<30?'Overweight':'Obese';
  var lo=(18.5*m*m).toFixed(1),hi=(24.9*m*m).toFixed(1);
  return {bmi:bmi,category:cat,healthyRange:lo+'–'+hi+' kg'};
}
function ffDiscount(price,off,extra,tax){
  var p=parseFloat(price),o=(off===''||off==null)?0:parseFloat(off),e=(extra===''||extra==null)?0:parseFloat(extra),t=(tax===''||tax==null)?0:parseFloat(tax);
  if(!isFinite(p)||!(p>=0)) return {error:'Enter the original price.'};
  if(!isFinite(o)||!isFinite(e)||!isFinite(t)) return {error:'Percentages must be between 0 and 100.'};
  if(o<0||o>100||e<0||e>100||t<0||t>100) return {error:'Percentages must be between 0 and 100.'};
  var after=p*(1-o/100)*(1-e/100);
  var final=after*(1+t/100);
  if(!isFinite(final)) return {error:'That price is too large to calculate.'};
  return {final:Math.round(final*100)/100,saved:Math.round((p-after)*100)/100,beforeTax:Math.round(after*100)/100};
}
function ffResizeDims(ow,oh,tw,th,lock){
  ow=+ow;oh=+oh;
  if(!isFinite(ow)||!isFinite(oh)||!(ow>0&&oh>0)) return {error:'No image loaded.'};
  function dim(v){ if(v===''||v==null) return null; var n=Number(v);
    if(!isFinite(n)||n<=0) return -1; return Math.round(n); }
  var w=dim(tw),h=dim(th),MAX=10000;
  if(w===-1||h===-1) return {error:'Width and height must be positive numbers.'};
  var out;
  if(lock){
    if(w!=null) out={w:w,h:Math.max(1,Math.round(oh*w/ow))};
    else if(h!=null) out={w:Math.max(1,Math.round(ow*h/oh)),h:h};
    else return {error:'Enter a width or height.'};
  } else {
    if(w==null||h==null) return {error:'Enter both width and height, or turn on lock aspect ratio.'};
    out={w:w,h:h};
  }
  if(!isFinite(out.w)||!isFinite(out.h)||out.w<1||out.h<1) return {error:'Width and height must be positive numbers.'};
  if(out.w>MAX||out.h>MAX) return {error:'Maximum size is 10000 px on each side. Your size would be '+out.w+'×'+out.h+'.'};
  return out;
}
function ffWrapText(text,maxChars){
  var lines=[];
  String(text||'').replace(/\r/g,'').split('\n').forEach(function(para){
    if(!para.trim()){lines.push('');return;}
    var words=para.split(/\s+/),cur='';
    words.forEach(function(w){
      while(w.length>maxChars){ if(cur){lines.push(cur);cur='';} lines.push(w.slice(0,maxChars)); w=w.slice(maxChars); }
      if(!cur) cur=w; else if((cur+' '+w).length<=maxChars) cur+=' '+w; else {lines.push(cur);cur=w;}
    });
    if(cur) lines.push(cur);
  });
  return lines;
}
/* Build an .ico file embedding PNG images: entries=[{size,png:Uint8Array}] */
function ffBuildIco(entries){
  var header=6+16*entries.length,total=header;
  entries.forEach(function(e){total+=e.png.length;});
  var buf=new Uint8Array(total),dv=new DataView(buf.buffer);
  dv.setUint16(0,0,true);dv.setUint16(2,1,true);dv.setUint16(4,entries.length,true);
  var off=header;
  entries.forEach(function(e,i){
    var p=6+16*i,s=e.size>=256?0:e.size;
    buf[p]=s;buf[p+1]=s;buf[p+2]=0;buf[p+3]=0;
    dv.setUint16(p+4,1,true);dv.setUint16(p+6,32,true);
    dv.setUint32(p+8,e.png.length,true);dv.setUint32(p+12,off,true);
    buf.set(e.png,off);off+=e.png.length;
  });
  return buf;
}
function ffCompressPreset(name){
  var map={small:{scale:1.1,quality:0.55,label:'Smallest size'},balanced:{scale:1.6,quality:0.72,label:'Balanced'},quality:{scale:2.2,quality:0.85,label:'Better quality'}};
  return map[name]||map.balanced;
}
if(typeof module!=='undefined'&&module.exports){module.exports={ffParseRanges,ffBMI,ffDiscount,ffResizeDims,ffWrapText,ffBuildIco,ffCompressPreset};}
