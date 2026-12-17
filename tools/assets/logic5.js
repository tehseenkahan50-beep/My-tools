'use strict';
/* FileFlip tools batch 5 logic. Pure functions, testable in Node. */

/* --- PDF page numbers --- */
function ffPageNumberLabel(index, total, format, start){
  index=parseInt(index,10); total=parseInt(total,10); start=parseInt(start,10);
  if(!isFinite(index)||index<0) return {error:'Page index is invalid.'};
  if(!isFinite(total)||total<1) return {error:'PDF has no pages.'};
  if(!isFinite(start)||start<0||start>100000) return {error:'Start number must be between 0 and 100000.'};
  var n=start+index, last=start+total-1;
  switch(format){
    case 'plain': return {text:String(n)};
    case 'slash': return {text:n+' / '+last};
    case 'page': return {text:'Page '+n};
    case 'pageof': return {text:'Page '+n+' of '+last};
    default: return {error:'Choose a page number format.'};
  }
}
function ffPageNumberPos(position, pageW, pageH, textW, fontSize){
  var m=36;
  switch(position){
    case 'bottom-center': return {x:(pageW-textW)/2, y:m};
    case 'bottom-right': return {x:pageW-m-textW, y:m};
    case 'bottom-left': return {x:m, y:m};
    case 'top-center': return {x:(pageW-textW)/2, y:pageH-m-fontSize};
    case 'top-right': return {x:pageW-m-textW, y:pageH-m-fontSize};
    case 'top-left': return {x:m, y:pageH-m-fontSize};
    default: return {error:'Choose a position.'};
  }
}

/* --- PDF watermark --- */
function ffWatermarkValidate(text, opacity, size, angle){
  text=String(text==null?'':text).trim();
  if(!text) return {error:'Type the watermark text first.'};
  if(text.length>80) return {error:'Watermark text is too long (80 characters max).'};
  opacity=parseFloat(opacity); size=parseFloat(size); angle=parseFloat(angle);
  if(!isFinite(opacity)||opacity<0.05||opacity>1) return {error:'Opacity must be between 5% and 100%.'};
  if(!isFinite(size)||size<10||size>200) return {error:'Font size must be between 10 and 200.'};
  if(!isFinite(angle)||angle<-90||angle>90) return {error:'Angle must be between -90 and 90 degrees.'};
  return {text:text, opacity:opacity, size:size, angle:angle};
}

/* --- PDF rotate / page ranges --- */
function ffNormalizeRotation(current, delta){
  current=parseInt(current,10); delta=parseInt(delta,10);
  if(!isFinite(current)||!isFinite(delta)) return {error:'Rotation angle is invalid.'};
  if([90,180,270,-90].indexOf(delta)<0) return {error:'Choose 90, 180 or 270 degrees.'};
  return {angle:((current+delta)%360+360)%360};
}
function ffParsePageRange(str, total){
  total=parseInt(total,10);
  if(!isFinite(total)||total<1) return {error:'PDF has no pages.'};
  str=String(str==null?'':str).trim();
  if(!str||/^all$/i.test(str)){ var all=[]; for(var i=1;i<=total;i++) all.push(i); return {pages:all}; }
  var seen={}, pages=[];
  var parts=str.split(',');
  for(var p=0;p<parts.length;p++){
    var part=parts[p].trim(); if(!part) continue;
    var m=part.match(/^(\d+)\s*-\s*(\d+)$/), single=part.match(/^(\d+)$/);
    var a,b;
    if(m){ a=+m[1]; b=+m[2]; }
    else if(single){ a=b=+single[1]; }
    else return {error:'Use page numbers like 1-3,5 or leave empty for all pages.'};
    if(a<1||b>total||a>b) return {error:'Pages must be between 1 and '+total+', low to high.'};
    for(var n=a;n<=b;n++){ if(!seen[n]){ seen[n]=1; pages.push(n); } }
  }
  if(!pages.length) return {error:'No pages selected.'};
  pages.sort(function(x,y){return x-y;});
  return {pages:pages};
}

/* --- CSV / spreadsheet rows --- */
function ffParseCsv(text){
  text=String(text==null?'':text);
  if(!text.trim()) return {error:'The file is empty.'};
  var rows=[], row=[], cell='', inQ=false;
  for(var i=0;i<text.length;i++){
    var c=text[i];
    if(inQ){
      if(c==='"'){ if(text[i+1]==='"'){ cell+='"'; i++; } else inQ=false; }
      else cell+=c;
    } else if(c==='"' && cell===''){ inQ=true; }
    else if(c===','){ row.push(cell); cell=''; }
    else if(c==='\n'||c==='\r'){
      if(c==='\r'&&text[i+1]==='\n') i++;
      row.push(cell); cell=''; rows.push(row); row=[];
    } else cell+=c;
  }
  if(cell!==''||row.length){ row.push(cell); rows.push(row); }
  rows=rows.filter(function(r){ return r.some(function(v){ return String(v).trim()!==''; }); });
  if(!rows.length) return {error:'No data rows found in the file.'};
  return {rows:rows};
}
function ffTableLayout(rows, pageW, margin){
  if(!rows||!rows.length) return {error:'No data to print.'};
  var cols=0; rows.forEach(function(r){ cols=Math.max(cols,r.length); });
  if(cols<1) return {error:'No columns found.'};
  if(cols>30) return {error:'Too many columns ('+cols+'). This tool prints up to 30 columns.'};
  margin=margin||36;
  var avail=pageW-margin*2, colW=avail/cols;
  return {cols:cols, colW:colW, fontSize:cols>10?7:(cols>6?8.5:10), landscape:cols>6};
}
function ffCellText(v, maxChars){
  var s=v==null?'':String(v);
  s=s.replace(/\s+/g,' ').trim();
  maxChars=maxChars||40;
  return s.length>maxChars ? s.slice(0,maxChars-1)+'…' : s;
}

/* --- Text wrapping (resume / cover letter PDF) --- */
function ffWrapText(text, maxChars){
  maxChars=maxChars||92;
  var out=[];
  String(text==null?'':text).split(/\n/).forEach(function(para){
    para=para.trim();
    if(!para){ out.push(''); return; }
    var words=para.split(/\s+/), line='';
    words.forEach(function(w){
      if(line && (line+' '+w).length>maxChars){ out.push(line); line=w; }
      else line=line?line+' '+w:w;
      while(line.length>maxChars){ out.push(line.slice(0,maxChars)); line=line.slice(maxChars); }
    });
    if(line) out.push(line);
  });
  return out;
}

/* --- Resume --- */
function ffResumeValidate(f){
  f=f||{};
  if(!String(f.name||'').trim()) return {error:'Your full name is required.'};
  if(f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(f.email).trim()))
    return {error:'That email does not look correct. Check it and try again.'};
  return {ok:true};
}
function ffResumeLines(f){
  f=f||{};
  var lines=[];
  function add(text,size,bold){ if(String(text||'').trim()) lines.push({text:String(text).trim(),size:size||11,bold:!!bold}); }
  function section(title, body){
    body=String(body||'').trim(); if(!body) return;
    add('',11,false); add(title.toUpperCase(),13,true);
    body.split(/\n/).forEach(function(l){
      l=l.trim(); if(!l) return;
      ffWrapText(l,92).forEach(function(w){ add(w,11,false); });
    });
  }
  add(f.name,20,true);
  add(f.title,13,false);
  var contact=[f.email,f.phone,f.city].map(function(v){return String(v||'').trim();}).filter(Boolean).join('  |  ');
  add(contact,10,false);
  section('Summary', f.summary);
  section('Skills', String(f.skills||'').split(/[\n,]+/).map(function(s){return s.trim();}).filter(Boolean).join(', '));
  section('Experience', f.experience);
  section('Education', f.education);
  section('Languages', f.languages);
  return lines;
}

/* --- Cover letter --- */
function ffCoverLetter(f){
  f=f||{};
  var name=String(f.name||'').trim(), job=String(f.job||'').trim(),
      company=String(f.company||'').trim(), skills=String(f.skills||'').trim(),
      years=parseFloat(f.years), tone=f.tone||'professional';
  if(!name) return {error:'Your name is required.'};
  if(!job) return {error:'The job title you are applying for is required.'};
  if(!company) return {error:'The company name is required.'};
  if(f.years!==''&&f.years!=null&&(!isFinite(years)||years<0||years>60))
    return {error:'Experience must be between 0 and 60 years.'};
  var exp=isFinite(years)&&years>0
    ? 'I bring '+years+(years===1?' year':' years')+' of hands-on experience'
    : 'I bring fresh energy and a strong willingness to learn';
  var skillLine=skills
    ? ' My key strengths include '+skills.replace(/\s*,\s*/g,', ')+'.'
    : '';
  var opener, closer;
  if(tone==='friendly'){
    opener='Hello '+company+' team,';
    closer='I would love the chance to talk about how I can help your team. Thank you for your time and consideration.';
  } else if(tone==='short'){
    opener='Dear Hiring Manager,';
    closer='Thank you for considering my application. I look forward to your reply.';
  } else {
    opener='Dear Hiring Manager,';
    closer='I would welcome the opportunity to discuss how my background fits your needs. Thank you for your time and consideration.';
  }
  var body=[
    opener,'',
    'I am writing to apply for the '+job+' position at '+company+'. '+exp+' that I believe matches what you are looking for.'+skillLine,
    '',
    'In my work I focus on doing things properly: clear communication, meeting deadlines, and learning quickly when something is new. I am confident I can contribute to '+company+' from day one while continuing to grow with your team.',
    '',
    closer,'',
    'Sincerely,',name
  ].join('\n');
  return {text:body};
}

/* --- Image crop / rotate geometry --- */
function ffCropRect(imgW,imgH,x,y,w,h){
  imgW=Math.round(imgW); imgH=Math.round(imgH);
  x=Math.round(x); y=Math.round(y); w=Math.round(w); h=Math.round(h);
  if(![imgW,imgH,x,y,w,h].every(isFinite)) return {error:'Crop values must be numbers.'};
  if(imgW<1||imgH<1) return {error:'Image size is invalid.'};
  if(w<1||h<1) return {error:'Crop width and height must be at least 1 pixel.'};
  x=Math.max(0,Math.min(x,imgW-1)); y=Math.max(0,Math.min(y,imgH-1));
  w=Math.min(w,imgW-x); h=Math.min(h,imgH-y);
  if(w<1||h<1) return {error:'Crop area is outside the image.'};
  return {x:x,y:y,w:w,h:h};
}
function ffCropAspect(imgW,imgH,ratio){
  /* largest centered rect with width/height = ratio; ratio 0 = free/full */
  if(!ratio||!isFinite(ratio)||ratio<=0) return {x:0,y:0,w:imgW,h:imgH};
  var w=imgW,h=Math.round(imgW/ratio);
  if(h>imgH){ h=imgH; w=Math.round(imgH*ratio); }
  return {x:Math.round((imgW-w)/2),y:Math.round((imgH-h)/2),w:w,h:h};
}
function ffRotateDims(w,h,angleDeg){
  angleDeg=((parseFloat(angleDeg)%360)+360)%360;
  if(!isFinite(angleDeg)) return {error:'Angle must be a number.'};
  var rad=angleDeg*Math.PI/180, cos=Math.abs(Math.cos(rad)), sin=Math.abs(Math.sin(rad));
  return {w:Math.max(1,Math.round(w*cos+h*sin)), h:Math.max(1,Math.round(w*sin+h*cos)), angle:angleDeg};
}

/* --- PDF text extraction grouping (pdf.js items) --- */
function ffGroupTextItems(items){
  /* items: [{str, x, y, h}] in PDF points, y from bottom. Returns lines top-to-bottom. */
  var sorted=(items||[]).filter(function(it){return it&&String(it.str).trim();})
    .slice().sort(function(a,b){ return (b.y-a.y)||(a.x-b.x); });
  var lines=[];
  sorted.forEach(function(it){
    var line=lines.length?lines[lines.length-1]:null;
    var tol=Math.max(2,(it.h||10)*0.5);
    if(line && Math.abs(line.y-it.y)<=tol) line.parts.push(it);
    else lines.push({y:it.y,parts:[it]});
  });
  return lines.map(function(l){
    return l.parts.sort(function(a,b){return a.x-b.x;})
      .map(function(p){return String(p.str).trim();}).join(' ')
      .replace(/\s+/g,' ').trim();
  }).filter(Boolean);
}

/* --- Minimal DOCX (store-only ZIP) writer --- */
var FF_CRC_TABLE=null;
function ffCrc32(bytes){
  if(!FF_CRC_TABLE){
    FF_CRC_TABLE=[];
    for(var n=0;n<256;n++){ var c=n;
      for(var k=0;k<8;k++) c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);
      FF_CRC_TABLE[n]=c>>>0; }
  }
  var crc=0xFFFFFFFF;
  for(var i=0;i<bytes.length;i++) crc=FF_CRC_TABLE[(crc^bytes[i])&0xFF]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
}
function ffUtf8(str){
  if(typeof TextEncoder!=='undefined') return new TextEncoder().encode(str);
  var out=[]; for(var i=0;i<str.length;i++){ var c=str.charCodeAt(i);
    if(c<128) out.push(c);
    else if(c<2048){ out.push(192|(c>>6),128|(c&63)); }
    else { out.push(224|(c>>12),128|((c>>6)&63),128|(c&63)); } }
  return new Uint8Array(out);
}
function ffZipStore(files){
  /* files: [{name, data:Uint8Array}] -> Uint8Array zip (no compression) */
  var chunks=[], central=[], offset=0;
  function u16(v){ return [v&255,(v>>8)&255]; }
  function u32(v){ return [v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255]; }
  files.forEach(function(f){
    var name=ffUtf8(f.name), data=f.data, crc=ffCrc32(data);
    var local=new Uint8Array([].concat(u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0)));
    chunks.push(local,name,data);
    var cen=new Uint8Array([].concat(u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),
      u32(0),u32(offset)));
    central.push(cen,name);
    offset+=local.length+name.length+data.length;
  });
  var centralSize=central.reduce(function(s,c){return s+c.length;},0);
  var end=new Uint8Array([].concat(u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),
    u32(centralSize),u32(offset),u16(0)));
  var all=chunks.concat(central,[end]);
  var total=all.reduce(function(s,c){return s+c.length;},0);
  var out=new Uint8Array(total), pos=0;
  all.forEach(function(c){ out.set(c,pos); pos+=c.length; });
  return out;
}
function ffXmlEsc(s){
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'');
}
function ffTextToDocx(paragraphs){
  var body=(paragraphs||[]).map(function(p){
    p=String(p==null?'':p);
    if(!p.trim()) return '<w:p/>';
    return '<w:p><w:r><w:t xml:space="preserve">'+ffXmlEsc(p)+'</w:t></w:r></w:p>';
  }).join('');
  var documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+
    body+'</w:body></w:document>';
  var contentTypes='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
    '<Default Extension="xml" ContentType="application/xml"/>'+
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  var rels='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return ffZipStore([
    {name:'[Content_Types].xml',data:ffUtf8(contentTypes)},
    {name:'_rels/.rels',data:ffUtf8(rels)},
    {name:'word/document.xml',data:ffUtf8(documentXml)}
  ]);
}

if(typeof module!=='undefined' && module.exports){
  module.exports={ffPageNumberLabel:ffPageNumberLabel,ffPageNumberPos:ffPageNumberPos,
    ffWatermarkValidate:ffWatermarkValidate,ffNormalizeRotation:ffNormalizeRotation,
    ffParsePageRange:ffParsePageRange,ffParseCsv:ffParseCsv,ffTableLayout:ffTableLayout,
    ffCellText:ffCellText,ffWrapText:ffWrapText,ffResumeValidate:ffResumeValidate,
    ffResumeLines:ffResumeLines,ffCoverLetter:ffCoverLetter,ffCropRect:ffCropRect,
    ffCropAspect:ffCropAspect,ffRotateDims:ffRotateDims,ffGroupTextItems:ffGroupTextItems,
    ffCrc32:ffCrc32,ffZipStore:ffZipStore,ffTextToDocx:ffTextToDocx,ffXmlEsc:ffXmlEsc};
}
