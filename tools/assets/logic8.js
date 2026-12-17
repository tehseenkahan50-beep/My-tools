'use strict';
/* FileFlip batch 8 pure logic. No backend; everything runs in the browser. */
function ffEsc8(s){return String(s==null?'':s).replace(/[&<>"']/g,function(m){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];});}

function ffUrlEncode(text,mode){
  text=String(text==null?'':text);
  if(!text) return {error:'Type or paste some text first.'};
  try{ return {result: mode==='uri' ? encodeURI(text) : encodeURIComponent(text)}; }
  catch(e){ return {error:'That text contains characters that cannot be URL-encoded.'}; }
}
function ffUrlDecode(text,mode){
  text=String(text==null?'':text).trim();
  if(!text) return {error:'Paste an encoded URL or text first.'};
  try{ return {result: mode==='uri' ? decodeURI(text) : decodeURIComponent(text.replace(/\+/g,' '))}; }
  catch(e){ return {error:'That is not valid URL encoding. Check for a stray % sign and try again.'}; }
}

/* Small safe Markdown subset: headings, bold, italic, code, links, lists, quote, rule.
   Raw HTML is escaped first, links only allow http/https/mailto. */
function ffMdInline(s){
  s=ffEsc8(s);
  s=s.replace(/`([^`]+)`/g,'<code>$1</code>');
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  s=s.replace(/(^|[^*])\*([^*\n]+)\*/g,'$1<em>$2</em>');
  s=s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,'<a href="$2" rel="noopener noreferrer">$1</a>');
  return s;
}
function ffMarkdownToHtml(md){
  md=String(md==null?'':md).replace(/\r\n?/g,'\n');
  if(!md.trim()) return {error:'Write some Markdown first.'};
  var lines=md.split('\n'),out=[],i=0,inCode=false,code=[],list=null;
  function closeList(){ if(list){out.push('</'+list+'>');list=null;} }
  for(i=0;i<lines.length;i++){
    var line=lines[i];
    if(/^```/.test(line)){
      if(inCode){ out.push('<pre><code>'+ffEsc8(code.join('\n'))+'</code></pre>'); code=[]; inCode=false; }
      else { closeList(); inCode=true; }
      continue;
    }
    if(inCode){ code.push(line); continue; }
    var h=line.match(/^(#{1,6})\s+(.*)$/);
    if(h){ closeList(); var n=h[1].length; out.push('<h'+n+'>'+ffMdInline(h[2].trim())+'</h'+n+'>'); continue; }
    if(/^\s*(-{3,}|\*{3,})\s*$/.test(line)){ closeList(); out.push('<hr>'); continue; }
    var ul=line.match(/^\s*[-*]\s+(.*)$/), ol=line.match(/^\s*\d+[.)]\s+(.*)$/);
    if(ul||ol){ var want=ul?'ul':'ol'; if(list!==want){closeList();out.push('<'+want+'>');list=want;}
      out.push('<li>'+ffMdInline((ul||ol)[1])+'</li>'); continue; }
    closeList();
    if(/^\s*>\s?(.*)$/.test(line)){ out.push('<blockquote>'+ffMdInline(line.replace(/^\s*>\s?/,''))+'</blockquote>'); continue; }
    if(!line.trim()) continue;
    out.push('<p>'+ffMdInline(line.trim())+'</p>');
  }
  if(inCode) out.push('<pre><code>'+ffEsc8(code.join('\n'))+'</code></pre>');
  closeList();
  return {html:out.join('\n')};
}

function ffWifiEscape(s){ return String(s).replace(/([\\;,:"'])/g,'\\$1'); }
function ffWifiQrString(o){
  o=o||{}; var ssid=String(o.ssid||'').trim(), sec=o.security||'WPA', pw=String(o.password||'');
  if(!ssid) return {error:'Enter your Wi-Fi network name (SSID) first.'};
  if(sec!=='nopass' && !pw) return {error:'Enter the Wi-Fi password, or choose "No password" for an open network.'};
  var s='WIFI:T:'+sec+';S:'+ffWifiEscape(ssid)+';';
  if(sec!=='nopass') s+='P:'+ffWifiEscape(pw)+';';
  if(o.hidden) s+='H:true;';
  return {result:s+';'};
}

function ffPriceTag(o){
  o=o||{}; var product=String(o.product||'').trim();
  var price=Number(o.price), old=o.oldPrice===''||o.oldPrice==null?null:Number(o.oldPrice);
  if(!product) return {error:'Enter the product name first.'};
  if(!isFinite(price)||price<0) return {error:'Enter a valid price (0 or more).'};
  if(old!==null && (!isFinite(old)||old<=0)) return {error:'Old price must be more than 0, or leave it empty.'};
  if(old!==null && old<price) return {error:'Old price is lower than the new price. Check both numbers.'};
  var pct=old?Math.round((1-price/old)*100):0;
  return {product:product,price:price,oldPrice:old,discountPct:pct,
    priceText:(o.currency||'Rs')+' '+price.toLocaleString('en-PK'),
    oldText:old?(o.currency||'Rs')+' '+old.toLocaleString('en-PK'):''};
}

function ffBarcodeValid(text){
  text=String(text==null?'':text);
  if(!text) return {error:'Type the barcode text or number first.'};
  if(text.length>48) return {error:'Keep it to 48 characters or fewer so the barcode stays scannable.'};
  if(/[^\x20-\x7E]/.test(text)) return {error:'Code 128 here supports English letters, numbers and common symbols only.'};
  return {result:text};
}
/* Code 128 set-B checksum, for verification display. */
function ffCode128Checksum(text){
  var sum=104; for(var i=0;i<text.length;i++) sum+=(text.charCodeAt(i)-32)*(i+1);
  return sum%103;
}

function ffParseLinks(text){
  var links=[],errors=[];
  String(text||'').split('\n').forEach(function(line,idx){
    line=line.trim(); if(!line) return;
    var parts=line.split('|');
    var label=(parts[0]||'').trim(), url=(parts.slice(1).join('|')||'').trim();
    if(!url && /^https?:\/\//i.test(label)){ url=label; label=url.replace(/^https?:\/\//,'').split('/')[0]; }
    if(!label||!url){ errors.push('Line '+(idx+1)+': write it as Label | https://example.com'); return; }
    if(!/^(https?:\/\/|mailto:|tel:)/i.test(url)){ errors.push('Line '+(idx+1)+': link must start with https://, mailto: or tel:'); return; }
    links.push({label:label,url:url});
  });
  return {links:links,errors:errors};
}
function ffLinkInBioHtml(o){
  o=o||{}; var name=String(o.name||'').trim(), bio=String(o.bio||'').trim();
  if(!name) return {error:'Enter your name or brand first.'};
  var parsed=ffParseLinks(o.linksText||'');
  if(parsed.errors.length) return {error:parsed.errors[0]};
  if(!parsed.links.length) return {error:'Add at least one link, one per line: Label | https://example.com'};
  var themes={dark:{bg:'#080616',card:'#14102e',text:'#f4f2ff',accent:'#ffc93c',btn:'#ffc93c',btnText:'#1a1400'},
    light:{bg:'#f6f6fb',card:'#ffffff',text:'#17142e',accent:'#6a4dff',btn:'#17142e',btnText:'#ffffff'},
    green:{bg:'#06231a',card:'#0b3527',text:'#eafff5',accent:'#3ddc84',btn:'#3ddc84',btnText:'#06231a'}};
  var t=themes[o.theme]||themes.dark;
  var btns=parsed.links.map(function(l){
    return '    <a class="btn" href="'+ffEsc8(l.url)+'" rel="noopener noreferrer">'+ffEsc8(l.label)+'</a>';
  }).join('\n');
  var html='<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n'+
  '<meta name="viewport" content="width=device-width, initial-scale=1">\n'+
  '<title>'+ffEsc8(name)+' — Links</title>\n'+
  '<meta name="description" content="'+ffEsc8(bio||name)+'">\n<style>\n'+
  'body{margin:0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:'+t.bg+';color:'+t.text+';text-align:center}\n'+
  'main{max-width:520px;margin:auto;padding:48px 20px}h1{margin:.2em 0}.bio{opacity:.85}\n'+
  '.btn{display:block;background:'+t.btn+';color:'+t.btnText+';text-decoration:none;font-weight:700;'+
  'padding:16px;border-radius:14px;margin:14px 0}\nfooter{opacity:.6;font-size:.85rem;margin-top:32px}\n</style></head><body><main>\n'+
  '  <h1>'+ffEsc8(name)+'</h1>\n'+(bio?'  <p class="bio">'+ffEsc8(bio)+'</p>\n':'')+btns+'\n'+
  '  <footer>Made with FileFlip free tools</footer>\n</main></body></html>';
  return {html:html,links:parsed.links};
}

function ffHashtags(topic){
  var words=String(topic||'').toLowerCase().replace(/[^a-z0-9\s]/g,' ').split(/\s+/).filter(Boolean);
  var tags=[]; if(words.length) tags.push('#'+words.join(''));
  words.slice(0,3).forEach(function(w){ var t='#'+w; if(tags.indexOf(t)<0) tags.push(t); });
  ['#Pakistan','#SmallBusiness','#OnlinePakistan'].forEach(function(t){ if(tags.indexOf(t)<0) tags.push(t); });
  return tags.slice(0,6).join(' ');
}
function ffCaptions(o){
  o=o||{}; var topic=String(o.topic||'').trim();
  if(!topic) return {error:'Write what your post is about first.'};
  var platform=o.platform||'Instagram', tone=o.tone||'friendly', tags=ffHashtags(topic);
  var openers={friendly:['Honestly? This one made my day.','Small moment, big smile.','Sharing this because it deserves a spot here.'],
    professional:['Quality speaks for itself.','Built with care, delivered with pride.','A closer look at what we do best.'],
    funny:['POV: you said "just one photo" 😄','Warning: may cause sudden cravings.','Nobody asked, but here it is anyway.'],
    sales:['Limited stock — once it is gone, it is gone.','Your sign to treat yourself today.','Order now and thank yourself later.']};
  var closers={Instagram:'Double tap if you agree ❤️',TikTok:'Follow for part 2 👀',Facebook:'Tag someone who needs to see this 👇',
    'YouTube Shorts':'Subscribe for daily videos ▶️',WhatsApp:'Reply to this status to order 📲'};
  var list=(openers[tone]||openers.friendly).map(function(op){
    return op+'\n'+topic+'\n'+(closers[platform]||closers.Instagram)+'\n'+tags;
  });
  list.push(topic+' ✨\n'+(closers[platform]||'')+'\n'+tags);
  return {captions:list};
}

function ffAiPrompts(o){
  o=o||{}; var subject=String(o.subject||'').trim(), style=String(o.style||'').trim(), details=String(o.details||'').trim();
  if(!subject) return {error:'Write your subject or topic first.'};
  var type=o.type||'image', d=details?(', '+details):'', s=style?(' in '+style+' style'):'';
  var map={
    image:['Create a high-quality image of '+subject+s+d+'. Sharp details, balanced composition, natural colours, no text, no watermark.',
      'A cinematic scene: '+subject+s+d+'. Dramatic lighting, shallow depth of field, ultra-detailed, 16:9.',
      'Minimal poster design featuring '+subject+s+d+'. Clean background, strong focal point, lots of empty space for text.'],
    writing:['Write a clear, engaging piece about '+subject+(style?(' in a '+style+' tone'):'')+d+'. Start with a strong hook, use short paragraphs, end with a question for the reader.',
      'Explain '+subject+' to a complete beginner'+d+'. Use simple words, one real-life example, and a short summary at the end.',
      'Write 5 social media captions about '+subject+(style?(' in a '+style+' tone'):'')+d+'. Each under 40 words, with hashtags.'],
    video:['Create a 10-second vertical (9:16) video: '+subject+s+d+'. Smooth camera movement, bright lighting, no text overlays.',
      'Storyboard a 30-second Short about '+subject+d+': hook in the first 2 seconds, 3 quick scenes, strong ending with a question.',
      'Animate this scene: '+subject+s+d+'. Characters move naturally, background stays consistent, loop-friendly ending.'],
    business:['Act as a business advisor. My idea: '+subject+d+'. Give me: target customer, first 3 steps this week, rough startup cost in PKR, and the biggest risk.',
      'Write a sales message for '+subject+(style?(' in a '+style+' tone'):'')+d+'. Short, honest, no fake claims, clear call to action.',
      'Make a 7-day content plan to promote '+subject+d+'. One post idea per day with hook and format.']};
  return {prompts:map[type]||map.image};
}

/* Canvas text wrapping shared by card/flyer/tag pages. Returns lines drawn. */
function ffWrapText(ctx,text,x,y,maxW,lineH,maxLines,align){
  var words=String(text||'').split(/\s+/).filter(Boolean),lines=[],cur='';
  words.forEach(function(w){ var t=cur?cur+' '+w:w;
    if(ctx.measureText(t).width>maxW && cur){ lines.push(cur); cur=w; } else cur=t; });
  if(cur) lines.push(cur);
  if(maxLines && lines.length>maxLines){ lines=lines.slice(0,maxLines);
    lines[maxLines-1]=lines[maxLines-1].replace(/\s*\S*$/,'')+'…'; }
  ctx.textAlign=align||'left';
  lines.forEach(function(l,i){ ctx.fillText(l,x,y+i*lineH); });
  return lines.length;
}
function ffFitFont(ctx,text,maxW,startPx,weight){
  var px=startPx;
  while(px>12){ ctx.font=(weight||'bold')+' '+px+'px system-ui, sans-serif';
    if(ctx.measureText(text).width<=maxW) break; px-=4; }
  return px;
}

if(typeof module!=='undefined'&&module.exports){module.exports={ffUrlEncode:ffUrlEncode,ffUrlDecode:ffUrlDecode,
 ffMarkdownToHtml:ffMarkdownToHtml,ffWifiQrString:ffWifiQrString,ffPriceTag:ffPriceTag,ffBarcodeValid:ffBarcodeValid,
 ffCode128Checksum:ffCode128Checksum,ffParseLinks:ffParseLinks,ffLinkInBioHtml:ffLinkInBioHtml,ffCaptions:ffCaptions,
 ffAiPrompts:ffAiPrompts,ffHashtags:ffHashtags,ffWrapText:ffWrapText,ffFitFont:ffFitFont,ffEsc8:ffEsc8};}
