'use strict';
/* FileFlip batch 6 pure logic. No network, no storage. */
function ffNum(v){ var n=parseFloat(v); return isFinite(n)?n:null; }
function ffHexToHsl(hex){
  var m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim()); if(!m) return null;
  var n=parseInt(m[1],16),r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
  var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,h=0,s=0,d=mx-mn;
  if(d){ s=l>0.5?d/(2-mx-mn):d/(mx+mn);
    if(mx===r)h=((g-b)/d+(g<b?6:0)); else if(mx===g)h=(b-r)/d+2; else h=(r-g)/d+4; h*=60; }
  return {h:h,s:s*100,l:l*100};
}
function ffHslToHex(h,s,l){
  h=((h%360)+360)%360; s=Math.max(0,Math.min(100,s))/100; l=Math.max(0,Math.min(100,l))/100;
  var c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2,r=0,g=0,b=0;
  if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}
  else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}
  function p(v){return ('0'+Math.round((v+m)*255).toString(16)).slice(-2);}
  return '#'+p(r)+p(g)+p(b);
}
function ffPalette(hex,harmony){
  var base=ffHexToHsl(hex); if(!base) return {error:'Enter a valid hex colour like #2563eb.'};
  var offs={analogous:[-40,-20,0,20,40],complementary:[0,30,180,210,150],
    triadic:[0,120,240,60,180],monochrome:[0,0,0,0,0],pastel:[0,60,120,180,240]}[harmony]||[0,30,180,210,150];
  var ls=harmony==='monochrome'?[25,40,55,70,85]:harmony==='pastel'?[78,78,78,78,78]:[45,60,50,60,40];
  var ss=harmony==='pastel'?65:Math.max(35,Math.min(90,base.s||70));
  var colors=offs.map(function(o,i){return ffHslToHex(base.h+o,ss,ls[i]);});
  return {colors:colors,css:':root{\n'+colors.map(function(c,i){return '  --color-'+(i+1)+': '+c+';';}).join('\n')+'\n}'};
}
function ffGradient(c1,c2,angle){
  if(!ffHexToHsl(c1)||!ffHexToHsl(c2)) return {error:'Pick two valid colours.'};
  var a=ffNum(angle); if(a===null) return {error:'Angle must be a number.'};
  a=((a%360)+360)%360;
  return {css:'background: linear-gradient('+a+'deg, '+c1+', '+c2+');',angle:a};
}
function ffZakat(o){
  o=o||{}; var keys=['cash','goldSilver','trade','receivables','debts','nisab'],v={};
  for(var i=0;i<keys.length;i++){ var n=o[keys[i]]===''||o[keys[i]]==null?0:ffNum(o[keys[i]]);
    if(n===null||n<0) return {error:'All amounts must be zero or positive numbers.'}; v[keys[i]]=n; }
  if(v.nisab<=0) return {error:'Enter today\u2019s nisab value in rupees (check current gold/silver price).'};
  var assets=v.cash+v.goldSilver+v.trade+v.receivables;
  var zakatable=Math.max(0,assets-v.debts);
  var due=zakatable>=v.nisab?zakatable*0.025:0;
  return {assets:assets,zakatable:zakatable,nisab:v.nisab,aboveNisab:zakatable>=v.nisab,zakat:due,rate:2.5};
}
var FF_GRADES={'A+':4,'A':4,'A-':3.7,'B+':3.3,'B':3,'B-':2.7,'C+':2.3,'C':2,'C-':1.7,'D+':1.3,'D':1,'F':0};
function ffGPA(text){
  var lines=String(text||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
  if(!lines.length) return {error:'Add at least one course, e.g. "A 3" (grade, credit hours).'};
  var pts=0,cr=0,rows=[];
  for(var i=0;i<lines.length;i++){
    var p=lines[i].split(/[\s,]+/).filter(Boolean);
    if(p.length<2) return {error:'Line '+(i+1)+' needs a grade and credit hours, e.g. "B+ 3".'};
    var g=p[0].toUpperCase(),gp=(g in FF_GRADES)?FF_GRADES[g]:ffNum(p[0]),c=ffNum(p[1]);
    if(gp===null||gp<0||gp>4) return {error:'Line '+(i+1)+': grade must be A to F or points 0 to 4.'};
    if(c===null||c<=0||c>30) return {error:'Line '+(i+1)+': credit hours must be above 0.'};
    pts+=gp*c;cr+=c;rows.push({grade:g,points:gp,credits:c});
  }
  return {gpa:pts/cr,credits:cr,points:pts,rows:rows};
}
function ffCGPA(text){
  var lines=String(text||'').split(/\r?\n/).map(function(s){return s.trim();}).filter(Boolean);
  if(!lines.length) return {error:'Add at least one semester, e.g. "3.5 15" (GPA, credit hours).'};
  var pts=0,cr=0;
  for(var i=0;i<lines.length;i++){
    var p=lines[i].split(/[\s,]+/).filter(Boolean);
    if(p.length<2) return {error:'Line '+(i+1)+' needs GPA and credit hours, e.g. "3.5 15".'};
    var g=ffNum(p[0]),c=ffNum(p[1]);
    if(g===null||g<0||g>4) return {error:'Line '+(i+1)+': GPA must be between 0 and 4.'};
    if(c===null||c<=0||c>60) return {error:'Line '+(i+1)+': credit hours must be above 0.'};
    pts+=g*c;cr+=c;
  }
  return {cgpa:pts/cr,credits:cr,semesters:lines.length,percentage:pts/cr/4*100};
}
function ffLoanOne(principal,ratePct,years,fee){
  var P=ffNum(principal),r=ffNum(ratePct),y=ffNum(years),f=fee===''||fee==null?0:ffNum(fee);
  if(P===null||P<=0) return {error:'Loan amount must be above 0.'};
  if(r===null||r<0||r>100) return {error:'Interest rate must be between 0 and 100%.'};
  if(y===null||y<=0||y>50) return {error:'Term must be between 0 and 50 years.'};
  if(f===null||f<0) return {error:'Fee cannot be negative.'};
  var n=Math.round(y*12),mr=r/1200;
  var emi=mr===0?P/n:P*mr*Math.pow(1+mr,n)/(Math.pow(1+mr,n)-1);
  var total=emi*n+f;
  return {emi:emi,months:n,totalPaid:total,totalInterest:total-P,fee:f};
}
function ffLoanCompare(a,b){
  var A=ffLoanOne(a.principal,a.rate,a.years,a.fee); if(A.error) return {error:'Loan A: '+A.error};
  var B=ffLoanOne(b.principal,b.rate,b.years,b.fee); if(B.error) return {error:'Loan B: '+B.error};
  var diff=Math.abs(A.totalPaid-B.totalPaid);
  return {a:A,b:B,cheaper:A.totalPaid===B.totalPaid?'equal':(A.totalPaid<B.totalPaid?'A':'B'),saving:diff};
}
function ffWrapLines(text,maxChars){
  var words=String(text||'').trim().split(/\s+/).filter(Boolean),lines=[],cur='';
  words.forEach(function(w){ if((cur+' '+w).trim().length>maxChars&&cur){lines.push(cur);cur=w;}else cur=(cur+' '+w).trim(); });
  if(cur)lines.push(cur); return lines;
}
if(typeof module!=='undefined'&&module.exports){module.exports={ffHexToHsl:ffHexToHsl,ffHslToHex:ffHslToHex,ffPalette:ffPalette,ffGradient:ffGradient,ffZakat:ffZakat,ffGPA:ffGPA,ffCGPA:ffCGPA,ffLoanOne:ffLoanOne,ffLoanCompare:ffLoanCompare,ffWrapLines:ffWrapLines};}
