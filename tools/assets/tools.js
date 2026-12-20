'use strict';
/* Shared helpers for FileFlip tools. All processing is local in the browser. */
function ffCopy(text, btn){
  text = text == null ? '' : String(text);
  if(!text.trim()){ ffAnnounce('Nothing to copy yet. Create a result first, then copy it.'); return Promise.resolve(false); }
  function done(ok){ if(btn){ var o=btn.dataset.ffLabel||btn.textContent; btn.dataset.ffLabel=o; btn.textContent=ok?'Copied!':'Copy failed — select and copy manually'; setTimeout(function(){btn.textContent=o;},1800);} }
  if(navigator.clipboard && navigator.clipboard.writeText){
    return navigator.clipboard.writeText(text).then(function(){done(true);return true;}).catch(function(){ var ok=ffCopyFallback(text); done(ok); return ok; });
  }
  var ok=ffCopyFallback(text); done(ok); return Promise.resolve(ok);
}
function ffCopyFallback(text){ var ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); var ok=false; try{ok=document.execCommand('copy');}catch(e){} document.body.removeChild(ta); return ok; }
var ffLastDownload={};
function ffSafeFilename(name){
  name=String(name||'fileflip-download').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,' ').trim();
  if(!name || name==='.' || name==='..') name='fileflip-download';
  return name.slice(0,180);
}
function ffDownload(blob, name){
  name=ffSafeFilename(name);
  if(!blob || !blob.size){ ffAnnounce('Download failed: the generated file was empty. Check your input and try again.'); return false; }
  var now=Date.now();
  if(ffLastDownload[name] && now-ffLastDownload[name]<900) return false; /* duplicate-click guard */
  ffLastDownload[name]=now;
  var url=URL.createObjectURL(blob), a=document.createElement('a');
  a.href=url; a.download=name; a.rel='noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){URL.revokeObjectURL(url);},4000);
  return true;
}
function ffPreviewURL(el, blob){
  if(el.dataset.ffUrl) URL.revokeObjectURL(el.dataset.ffUrl);
  var url=URL.createObjectURL(blob); el.dataset.ffUrl=url; el.src=url; return url;
}
function ffFmtBytes(n){ if(n<1024) return n+' B'; if(n<1048576) return (n/1024).toFixed(1)+' KB'; return (n/1048576).toFixed(2)+' MB'; }
function ffAnnounce(msg){
  if(typeof document==='undefined') return;
  var el=document.querySelector('[data-ff-status]');
  if(!el){ el=document.createElement('div'); el.setAttribute('data-ff-status',''); el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); el.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; document.body.appendChild(el); }
  el.textContent=''; setTimeout(function(){el.textContent=msg;},30);
}
/* Validate a chosen file by size and (where known) magic bytes, not extension alone.
   Returns a Promise<string|null>: error message or null when acceptable. */
function ffValidateFile(file, opts){
  opts=opts||{}; var maxMB=opts.maxMB||50;
  if(!file) return Promise.resolve('No file selected. Choose a file first.');
  if(!file.size) return Promise.resolve('That file is empty (0 bytes). Choose a different file.');
  if(file.size>maxMB*1048576) return Promise.resolve('That file is '+ffFmtBytes(file.size)+', over the '+maxMB+' MB limit for this tool. Compress it or choose a smaller file.');
  if(!opts.magic) return Promise.resolve(null);
  return file.slice(0,16).arrayBuffer().then(function(buf){
    var b=new Uint8Array(buf), ok=opts.magic.some(function(sig){ return sig.every(function(v,i){return b[i]===v;}); });
    return ok?null:'That file does not look like a supported '+(opts.kind||'file')+'. Its contents do not match its type — choose the original file and try again.';
  }).catch(function(){ return 'The file could not be read. It may be corrupted or still downloading — try again.'; });
}
var FF_MAGIC={ pdf:[[0x25,0x50,0x44,0x46]], jpg:[[0xFF,0xD8,0xFF]], png:[[0x89,0x50,0x4E,0x47]], gif:[[0x47,0x49,0x46,0x38]], webp:[[0x52,0x49,0x46,0x46]], zip:[[0x50,0x4B,0x03,0x04]] };
/* Render QR text to canvas using vendored qrcode-generator (MIT, Kazuhiko Arase). Auto type number. */
function ffRenderQR(canvas, text, size){
  size = size || 512;
  var qr=null, lastErr=null;
  for(var t=1;t<=40;t++){ try{ qr=qrcode(t,'M'); qr.addData(text); qr.make(); break; }catch(e){ lastErr=e; qr=null; } }
  if(!qr) throw new Error('Text is too long for a QR code. Shorten it and try again.');
  var count=qr.getModuleCount(), quiet=4, scale=Math.max(1,Math.floor(size/(count+quiet*2))), dim=(count+quiet*2)*scale;
  canvas.width=dim; canvas.height=dim;
  var ctx=canvas.getContext('2d'); ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,dim,dim); ctx.fillStyle='#000000';
  for(var r=0;r<count;r++) for(var c=0;c<count;c++) if(qr.isDark(r,c)) ctx.fillRect((c+quiet)*scale,(r+quiet)*scale,scale,scale);
  return dim;
}
function ffEsc(s){ return String(s).replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];}); }
/* Phase 2 shared accessibility/UX enhancement for every tool page. */

/* PDF from text lines; non-Latin (e.g. Urdu) rendered via canvas so characters are preserved. */
async function ffPdfFromLines(lines,filename){
  var doc=await PDFLib.PDFDocument.create(),page=doc.addPage([595.28,841.89]);
  var nonLatin=lines.some(function(l){return /[^\x00-\x7F]/.test(l.text);});
  if(nonLatin){
    var c=document.createElement('canvas');c.width=1240;c.height=1754;var x=c.getContext('2d');
    x.fillStyle='#fff';x.fillRect(0,0,1240,1754);x.fillStyle='#111';var y=110;
    lines.forEach(function(l){var s=(l.size||12)*2.08;x.font=(l.bold?'bold ':'')+s+'px sans-serif';
      var rtl=/[\u0600-\u06FF]/.test(l.text);x.direction=rtl?'rtl':'ltr';x.textAlign=rtl?'right':'left';
      x.fillText(l.text,rtl?1140:100,y);y+=s+18;});
    var png=await new Promise(function(r){c.toBlob(r,'image/png');});
    var img=await doc.embedPng(await png.arrayBuffer());
    page.drawImage(img,{x:0,y:0,width:595.28,height:841.89});
  } else {
    var font=await doc.embedFont(PDFLib.StandardFonts.Helvetica),bold=await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    var yy=780;lines.forEach(function(l){page.drawText(String(l.text).replace(/[^\x20-\x7E]/g,''),{x:50,y:yy,size:l.size||12,font:l.bold?bold:font});yy-=(l.size||12)+10;});
  }
  var bytes=await doc.save();return ffDownload(new Blob([bytes],{type:'application/pdf'}),filename);
}

function ffEnhance(){
  document.querySelectorAll('.out,.err,#status,textarea[readonly]').forEach(function(el){
    if(!el.hasAttribute('aria-live')) el.setAttribute('aria-live','polite');
    if(el.classList.contains('err')) el.setAttribute('role','alert'); else if(!el.hasAttribute('role')) el.setAttribute('role','status');
  });
  document.querySelectorAll('button:not([type])').forEach(function(b){ b.type='button'; });
  document.querySelectorAll('a[target="_blank"]').forEach(function(a){ a.rel='noopener noreferrer'; });
  document.querySelectorAll('input,textarea,select').forEach(function(el){
    if(el.getAttribute('aria-label')||el.id&&document.querySelector('label[for="'+el.id+'"]')) return;
    var lab=el.closest('label')||el.parentElement&&el.parentElement.querySelector('label');
    var name=(lab&&lab.textContent.trim())||el.placeholder||el.name||el.id||'Input';
    el.setAttribute('aria-label',name.replace(/\s+/g,' ').slice(0,90));
  });
  /* File guard: size limits + magic-byte type check before tool handlers process. */
  document.querySelectorAll('input[type="file"]').forEach(function(input){
    input.addEventListener('change',function(){
      var accept=(input.accept||'').toLowerCase(), files=Array.prototype.slice.call(input.files||[]);
      var kind=null,magic=null,maxMB=50;
      if(accept.indexOf('pdf')>-1){kind='PDF';magic=FF_MAGIC.pdf;maxMB=50;}
      else if(accept.indexOf('image')>-1){kind='image';magic=FF_MAGIC.jpg.concat(FF_MAGIC.png,FF_MAGIC.gif,FF_MAGIC.webp);maxMB=25;}
      else if(accept.indexOf('docx')>-1||accept.indexOf('word')>-1){kind='Word document';magic=FF_MAGIC.zip;maxMB=25;}
      files.forEach(function(f){
        ffValidateFile(f,{maxMB:maxMB,magic:magic,kind:kind}).then(function(err){
          if(err){ input.value=''; ffAnnounce(err); var out=document.querySelector('.err')||document.querySelector('.out'); if(out){out.hidden=false;out.textContent=err;} }
        });
      });
    },true);
  });
  var go=document.getElementById('go');
  if(go && window.MutationObserver){ new MutationObserver(function(){ go.setAttribute('aria-busy', go.disabled && go.dataset.ffStarted ? 'true':'false'); }).observe(go,{attributes:true,attributeFilter:['disabled']});
    go.addEventListener('click',function(){ go.dataset.ffStarted='1'; go.setAttribute('aria-busy','true'); ffAnnounce('Processing locally in your browser…'); }); }
  /* Consistent Clear control in the first tool card when the page has none. */
  var card=document.querySelector('main .card');
  if(card && !/clear|reset/i.test(card.textContent)){
    var btn=document.createElement('button'); btn.type='button'; btn.className='secondary'; btn.textContent='Clear';
    btn.setAttribute('aria-label','Clear all inputs and results on this page');
    btn.addEventListener('click',function(){
      card.querySelectorAll('input,textarea,select').forEach(function(el){
        if(el.type==='checkbox'||el.type==='radio') el.checked=el.defaultChecked;
        else if(el.tagName==='SELECT') el.selectedIndex=0;
        else el.value=el.defaultValue||'';
        el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true}));
      });
      document.querySelectorAll('.out').forEach(function(el){ if(el.id!=='printarea') el.textContent=''; });
      var first=card.querySelector('input,textarea,select'); if(first) first.focus();
    });
    card.appendChild(btn);
  }
}
if(typeof document!=='undefined'){
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',ffEnhance); else ffEnhance();
}
if(typeof module!=='undefined' && module.exports){ module.exports={ffFmtBytes:ffFmtBytes,ffEsc:ffEsc,ffSafeFilename:ffSafeFilename,ffValidateFile:ffValidateFile,FF_MAGIC:FF_MAGIC}; }
/* One-time cleanup: unregister any old service worker. Remove after a few weeks. */if('serviceWorker' in navigator){navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister();});}).catch(function(){});}
