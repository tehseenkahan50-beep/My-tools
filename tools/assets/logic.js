'use strict';
/* Pure logic for FileFlip tools — used by pages and Node tests. No network, no storage. */

/* 1 WhatsApp */
function ffWhatsAppLink(phone, message){
  var digits = String(phone||'').replace(/\D/g,'');
  if(digits.indexOf('00')===0) digits = digits.slice(2);
  if(/^03\d{9}$/.test(digits)) digits = '92'+digits.slice(1); /* Pakistan local mobile */
  if(digits.charAt(0)==='0' || digits.length<10 || digits.length>15) return {error:'Enter a valid phone number with country code, for example 923001234567.'};
  var url = 'https://wa.me/'+digits;
  if(message && String(message).trim()) url += '?text='+encodeURIComponent(String(message).trim());
  return {url:url, digits:digits};
}

/* 3 YouTube titles + hashtags */
function ffYouTube(topic, niche){
  topic = String(topic||'').trim().replace(/\s+/g,' ');
  if(!topic) return {error:'Enter your video topic first.'};
  var T = topic.charAt(0).toUpperCase()+topic.slice(1);
  var titles = [
    T+' — Full Guide for Beginners',
    'How to '+topic+' (Step by Step)',
    T+': 7 Mistakes to Avoid',
    'I Tried '+topic+' for 30 Days — Honest Results',
    T+' Explained in 10 Minutes',
    'Stop Doing '+topic+' Wrong!',
    T+' Tips Nobody Tells You',
    'The Easiest Way to '+topic+' in 2026'
  ];
  var words = topic.toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).filter(Boolean);
  var tags = ['#shorts','#'+words.join('')];
  words.forEach(function(w){ if(w.length>2) tags.push('#'+w); });
  if(niche) String(niche).toLowerCase().replace(/[^a-z0-9 ]/g,'').split(/\s+/).forEach(function(w){ if(w.length>2) tags.push('#'+w); });
  ['#viral','#trending','#learn','#tips','#howto'].forEach(function(t){ tags.push(t); });
  var seen={}, hashtags=[];
  tags.forEach(function(t){ if(t.length>1 && !seen[t]){ seen[t]=1; hashtags.push(t);} });
  titles=titles.map(function(t){return t.length>100?t.slice(0,97).trim()+'...':t;});
  return {titles:titles, hashtags:hashtags.slice(0,15)};
}

/* 4 PKR freelancer calculator */
function ffFreelancer(amountUSD, rate, feePct){
  var a=parseFloat(amountUSD), r=parseFloat(rate), f=parseFloat(feePct);
  if(!isFinite(a)||!(a>0)) return {error:'Enter an amount in USD greater than 0.'};
  if(!isFinite(r)||!(r>0)) return {error:'Enter the USD to PKR rate, for example 280.'};
  if(isNaN(f)||f<0||f>100) return {error:'Fee must be between 0 and 100 percent.'};
  var gross=a*r, fee=gross*f/100, net=gross-fee;
  if(!isFinite(net)) return {error:'That amount is too large to calculate.'};
  return {gross:gross, fee:fee, net:net, perDollar:net/a};
}

/* 5 Roman Urdu -> Urdu script (rule based, common words dictionary + phonetic rules) */
var FF_URDU_DICT = {
  'assalamualaikum':'السلام علیکم','salam':'سلام','allah':'اللہ','muhammad':'محمد','inshallah':'ان شاء اللہ','mashallah':'ماشاء اللہ','alhamdulillah':'الحمدللہ',
  'mein':'میں','main':'میں','hai':'ہے','hain':'ہیں','ho':'ہو','hoon':'ہوں','hun':'ہوں','hon':'ہوں','tha':'تھا','thi':'تھی','the':'تھے','aur':'اور','or':'اور','ka':'کا','ki':'کی','ke':'کے','ko':'کو','se':'سے','par':'پر','per':'پر','ne':'نے','bhi':'بھی','nahi':'نہیں','nahin':'نہیں','kya':'کیا','kyun':'کیوں','kyu':'کیوں','kab':'کب','kahan':'کہاں','kaise':'کیسے','kaisa':'کیسا','kaun':'کون','kon':'کون',
  'aap':'آپ','ap':'آپ','tum':'تم','mera':'میرا','meri':'میری','mere':'میرے','tera':'تیرا','uska':'اس کا','iska':'اس کا','yeh':'یہ','ye':'یہ','woh':'وہ','wo':'وہ','yehi':'یہی','wahi':'وہی',
  'ghar':'گھر','pani':'پانی','khana':'کھانا','kaam':'کام','kam':'کام','din':'دن','raat':'رات','subah':'صبح','shaam':'شام','sham':'شام','aaj':'آج','kal':'کل','abhi':'ابھی','phir':'پھر','bahut':'بہت','bohat':'بہت','bohot':'بہت','acha':'اچھا','accha':'اچھا','theek':'ٹھیک','thik':'ٹھیک','bura':'برا','bara':'بڑا','chota':'چھوٹا','naya':'نیا','purana':'پرانا',
  'dost':'دوست','bhai':'بھائی','behen':'بہن','bahan':'بہن','amma':'اماں','abu':'ابو','walid':'والد','beta':'بیٹا','beti':'بیٹی','bacha':'بچہ','aadmi':'آدمی','admi':'آدمی','aurat':'عورت','log':'لوگ',
  'pakistan':'پاکستان','karachi':'کراچی','lahore':'لاہور','islamabad':'اسلام آباد','urdu':'اردو','angrezi':'انگریزی','english':'انگریزی',
  'shukriya':'شکریہ','meherbani':'مہربانی','khuda':'خدا','hafiz':'حافظ','dua':'دعا','namaz':'نماز','masjid':'مسجد','quran':'قرآن','islam':'اسلام','muslim':'مسلم',
  'paisa':'پیسہ','paise':'پیسے','rupay':'روپے','rupee':'روپیہ','mohabbat':'محبت','pyar':'پیار','dil':'دل','zindagi':'زندگی','waqt':'وقت','saal':'سال','mahina':'مہینہ','hafta':'ہفتہ',
  'karo':'کرو','karna':'کرنا','karta':'کرتا','karti':'کرتی','jao':'جاؤ','jana':'جانا','aao':'آؤ','aana':'آنا','dekho':'دیکھو','suno':'سنو','bolo':'بولو','samjho':'سمجھو','chahiye':'چاہیے','chahye':'چاہیے','sakta':'سکتا','sakti':'سکتی','hoga':'ہوگا','hogi':'ہوگی','raha':'رہا','rahi':'رہی','gaya':'گیا','gayi':'گئی','aaya':'آیا','aya':'آیا',
  'kitaab':'کتاب','kitab':'کتاب','school':'اسکول','madrasa':'مدرسہ','ustad':'استاد','shagird':'شاگرد','ilm':'علم','seekho':'سیکھو','seekhna':'سیکھنا',
  'khush':'خوش','khushi':'خوشی','gham':'غم','mushkil':'مشکل','aasan':'آسان','asan':'آسان','sach':'سچ','jhoot':'جھوٹ','galat':'غلط','sahi':'صحیح','sab':'سب','kuch':'کچھ','koi':'کوئی','har':'ہر','jab':'جب','tab':'تب','agar':'اگر','lekin':'لیکن','magar':'مگر','isliye':'اس لیے','kyunki':'کیونکہ','kyunke':'کیونکہ'
};
function ffRomanWord(w){
  var lower=w.toLowerCase();
  if(FF_URDU_DICT[lower]) return FF_URDU_DICT[lower];
  var s=lower, out='', i=0;
  var rules=[['kh','کھ'],['gh','گھ'],['chh','چھ'],['ch','چ'],['sh','ش'],['zh','ژ'],['th','تھ'],['dh','دھ'],['bh','بھ'],['ph','پھ'],['jh','جھ'],['aa','ا'],['ee','ی'],['oo','و'],['ai','ے'],['au','و'],['ay','ے'],['ey','ے']];
  var single={a:'ا',b:'ب',c:'ک',d:'د',e:'ے',f:'ف',g:'گ',h:'ح',i:'ی',j:'ج',k:'ک',l:'ل',m:'م',n:'ن',o:'و',p:'پ',q:'ق',r:'ر',s:'س',t:'ت',u:'و',v:'و',w:'و',x:'کس',y:'ی',z:'ز'};
  while(i<s.length){
    var matched=false;
    for(var k=0;k<rules.length;k++){ if(s.substr(i,rules[k][0].length)===rules[k][0]){ out+=rules[k][1]; i+=rules[k][0].length; matched=true; break; } }
    if(matched) continue;
    var ch=s[i];
    if(single[ch]) out+=single[ch]; else out+=ch;
    i++;
  }
  return out;
}
function ffRomanUrdu(text){
  if(!String(text||'').trim()) return {error:'Type some Roman Urdu first, for example: mein theek hoon.'};
  var out=String(text).split(/(\s+)/).map(function(part){
    if(/^\s+$/.test(part)||!part) return part;
    var m=part.match(/^([^A-Za-z]*)([A-Za-z]+(?:-[A-Za-z]+)*)([^A-Za-z]*)$/);
    if(m&&m[2].indexOf('-')>-1) return m[1]+m[2].split('-').map(ffRomanWord).join(' ')+m[3];
    if(!m) return part;
    return m[1]+ffRomanWord(m[2])+m[3];
  }).join('');
  return {text:out};
}

/* 7 Age calculator */
function ffStrictDate(s){
  var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s||''));
  if(!m) return null;
  var y=+m[1],mo=+m[2],d=+m[3];
  if(y<1||mo<1||mo>12||d<1||d>31) return null;
  var dt=new Date(y,mo-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d) return null; /* rejects 31 Feb, 29 Feb non-leap */
  return dt;
}
function ffAge(dobStr, onStr){
  var dob=ffStrictDate(dobStr);
  if(!dob) return {error:'Enter a valid date of birth (impossible dates like 31 February are not accepted).'};
  var on=onStr?ffStrictDate(onStr):new Date();
  if(!on) return {error:'Enter a valid age-on date.'};
  on=new Date(on.getFullYear(),on.getMonth(),on.getDate());
  if(dob>on) return {error:'Date of birth cannot be in the future.'};
  var years=on.getFullYear()-dob.getFullYear(), months=on.getMonth()-dob.getMonth(), days=on.getDate()-dob.getDate();
  if(days<0){ months--; var anchor=new Date(dob.getFullYear(),dob.getMonth()+years*12+months,1);
    var dim=new Date(anchor.getFullYear(),anchor.getMonth()+1,0).getDate();
    anchor=new Date(anchor.getFullYear(),anchor.getMonth(),Math.min(dob.getDate(),dim));
    days=Math.round((on-anchor)/86400000); }
  if(months<0){ years--; months+=12; }
  var totalDays=Math.round((on-dob)/86400000);
  var next=new Date(on.getFullYear(),dob.getMonth(),dob.getDate());
  if(next<=on) next=new Date(on.getFullYear()+1,dob.getMonth(),dob.getDate());
  var daysToBirthday=Math.round((next-on)/86400000);
  return {years:years, months:months, days:days, totalDays:totalDays, totalMonths:years*12+months, daysToBirthday:daysToBirthday, nextBirthday:next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0')+'-'+String(next.getDate()).padStart(2,'0')};
}

/* 9 Password generator (crypto) */
function ffPassword(len, opts, randInt){
  len=parseInt(len,10);
  if(isNaN(len)||len<4||len>128) return {error:'Length must be between 4 and 128.'};
  var sets=[];
  if(opts.lower) sets.push('abcdefghijkmnpqrstuvwxyz');
  if(opts.upper) sets.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
  if(opts.digits) sets.push('23456789');
  if(opts.symbols) sets.push('!@#$%^&*()-_=+[]{}<>?');
  if(!sets.length) return {error:'Select at least one character type.'};
  randInt = randInt || function(max){ var a=new Uint32Array(1); var limit=Math.floor(4294967296/max)*max; do{ crypto.getRandomValues(a); }while(a[0]>=limit); return a[0]%max; };
  var all=sets.join(''), chars=[];
  sets.forEach(function(s){ chars.push(s[randInt(s.length)]); });
  while(chars.length<len) chars.push(all[randInt(all.length)]);
  for(var i=chars.length-1;i>0;i--){ var j=randInt(i+1); var t=chars[i]; chars[i]=chars[j]; chars[j]=t; }
  var pool=all.length, entropy=Math.round(len*Math.log2(pool));
  return {password:chars.join('').slice(0,len), entropy:entropy, strength: entropy<50?'Weak':entropy<80?'Good':entropy<110?'Strong':'Excellent'};
}

/* 10 Word counter */
function ffWordCount(text){
  text=String(text||'');
  var words=text.trim()?text.trim().split(/\s+/).length:0;
  var sentences=(text.replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc)\./g,'$1').match(/[.!?]+(?=\s|$)/g)||[]).length;
  var paragraphs=text.trim()?text.trim().split(/\n\s*\n/).filter(function(p){return p.trim();}).length:0;
  var freq={};
  (text.toLowerCase().match(/[\p{L}\p{N}']+/gu)||[]).forEach(function(w){ if(w.length>2) freq[w]=(freq[w]||0)+1; });
  var top=Object.keys(freq).sort(function(a,b){return freq[b]-freq[a];}).slice(0,8).map(function(w){return {word:w,count:freq[w]};});
  return {words:words, chars:text.length, charsNoSpaces:text.replace(/\s/g,'').length, sentences:sentences, paragraphs:paragraphs,
    readingMin:words?Math.max(1,Math.round(words/200)):0, speakingMin:words?Math.max(1,Math.round(words/130)):0, top:top};
}

/* 8 QR content builders */
function ffQRText(type, f){
  f=f||{};
  if(type==='url'){ var u=String(f.url||'').trim(); if(!u) return {error:'Enter a website link.'}; if(!/^https?:\/\//i.test(u)) u='https://'+u; return {text:u}; }
  if(type==='text'){ if(!String(f.text||'').trim()) return {error:'Enter some text.'}; return {text:String(f.text).trim()}; }
  if(type==='wifi'){ if(!String(f.ssid||'').trim()) return {error:'Enter the Wi-Fi name (SSID).'};
    var esc=function(s){return String(s).replace(/([\\;,":])/g,'\\$1');};
    var sec=f.security||'WPA';return {text:'WIFI:T:'+sec+';S:'+esc(f.ssid.trim())+';'+(sec==='nopass'?'':'P:'+esc(f.password||'')+';')+';'}; }
  if(type==='phone'){ var d=String(f.phone||'').replace(/[^\d+]/g,''); if(d.replace(/\D/g,'').length<7) return {error:'Enter a valid phone number.'}; return {text:'tel:'+d}; }
  if(type==='email'){ var e=String(f.email||'').trim(); if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return {error:'Enter a valid email address.'};
    return {text:'mailto:'+e+(f.subject?'?subject='+encodeURIComponent(f.subject):'')}; }
  return {error:'Unknown QR type.'};
}

if(typeof module!=='undefined' && module.exports){
  module.exports={ffWhatsAppLink:ffWhatsAppLink,ffYouTube:ffYouTube,ffFreelancer:ffFreelancer,ffRomanUrdu:ffRomanUrdu,ffAge:ffAge,ffStrictDate:ffStrictDate,ffPassword:ffPassword,ffWordCount:ffWordCount,ffQRText:ffQRText};
}
