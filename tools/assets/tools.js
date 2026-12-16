'use strict';
/* Shared helpers for FileFlip tools. All processing is local in the browser. */
function ffCopy(text, btn){
  function done(){ if(btn){ var o=btn.textContent; btn.textContent='Copied!'; setTimeout(function(){btn.textContent=o;},1500);} }
  if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(text).then(done).catch(function(){ ffCopyFallback(text); done(); }); }
  else { ffCopyFallback(text); done(); }
}
function ffCopyFallback(text){ var ta=document.createElement('textarea'); ta.value=text; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); try{document.execCommand('copy');}catch(e){} document.body.removeChild(ta); }
function ffDownload(blob, name){ var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){URL.revokeObjectURL(a.href); a.remove();},400); }
function ffFmtBytes(n){ if(n<1024) return n+' B'; if(n<1048576) return (n/1024).toFixed(1)+' KB'; return (n/1048576).toFixed(2)+' MB'; }
/* Render QR text to canvas using vendored qrcode-generator (MIT, Kazuhiko Arase). Auto type number. */
function ffRenderQR(canvas, text, size){
  size = size || 512;
  var qr=null, lastErr=null;
  for(var t=1;t<=40;t++){ try{ qr=qrcode(t,'M'); qr.addData(text); qr.make(); break; }catch(e){ lastErr=e; qr=null; } }
  if(!qr) throw new Error('Text is too long for a QR code.');
  var count=qr.getModuleCount(), quiet=4, scale=Math.max(1,Math.floor(size/(count+quiet*2))), dim=(count+quiet*2)*scale;
  canvas.width=dim; canvas.height=dim;
  var ctx=canvas.getContext('2d'); ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,dim,dim); ctx.fillStyle='#000000';
  for(var r=0;r<count;r++) for(var c=0;c<count;c++) if(qr.isDark(r,c)) ctx.fillRect((c+quiet)*scale,(r+quiet)*scale,scale,scale);
  return dim;
}
function ffEsc(s){ return String(s).replace(/[&<>"']/g,function(m){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];}); }
if(typeof module!=='undefined' && module.exports){ module.exports={ffFmtBytes:ffFmtBytes,ffEsc:ffEsc}; }
