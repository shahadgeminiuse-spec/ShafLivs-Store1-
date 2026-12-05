const colourWords=[['green',/\bgreen\b|பச்சை/i],['red',/\bred\b|சிவப்பு/i],['white',/\bwhite\b|வெள்ளை/i],['black',/\bblack\b|கருப்பு/i],['blue',/\bblue\b|நீலம்/i],['navy',/\bnavy\b/i],['teal',/\bteal\b/i],['olive',/\bolive\b/i],['beige',/\bbeige\b/i]];
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const cash=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let previewSession=null;
function getToken(){
 if(!previewSession?.token||previewSession.until<=Date.now())throw Error('Sign in to the separate try-on preview again.');
 return previewSession.token;
}
async function signInPreview(cfg,email,password,signal){
 const u=new URL(cfg.url);
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(u.origin)||u.origin!==cfg.url||
    u.hostname==='acxhrvrnemkpgzrozlqd.supabase.co')throw Error('Preview sign-in is not configured.');
 const r=await fetch(u.origin+'/auth/v1/token?grant_type=password',{
  method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},
  body:JSON.stringify({email,password}),cache:'no-store',redirect:'error',signal
 });
 const z=await r.json().catch(()=>({}));
 if(!r.ok||!z.access_token||!Number.isFinite(z.expires_in))throw Error('Sign-in failed. Use the test account from the try-on preview project.');
 return {token:z.access_token,until:Date.now()+z.expires_in*1000,origin:u.origin};
}
async function imageFile(f){
 if(!f||!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>16*1024**2)throw Error('Choose a JPG, PNG or WebP photo up to 16 MB.');
 const im=await createImageBitmap(f);try{
  const r=Math.min(1,1600/Math.max(im.width,im.height)),c=el('canvas');
  c.width=Math.max(1,Math.round(im.width*r));c.height=Math.max(1,Math.round(im.height*r));
  const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
  const p=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.84));if(!p||p.size>3*1024**2)throw Error('Choose a smaller photo.');return p;
 }finally{im.close()}
}
async function request(path,options,signal){
 const token=await getToken();
 return fetch(path,{...options,signal,cache:'no-store',headers:{Authorization:'Bearer '+token}});
}
async function parsed(r){
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(({
  tryon_not_enabled:'Generative try-on is not enabled in this preview yet.',
  combo_tryon_unavailable:'This combo does not have approved try-on reference photos yet.',
  photo_or_garment_rejected:'Try a clear, front-facing full-body photo.',
  tryon_limit_reached:'Try-on limit reached. Please try later.',
  sign_in_required:'Please sign in again on this preview.',
  preview_expired:'This preview has expired.',
 })[j.error]||'Could not complete this try-on. Please try again.');
 return j;
}
export function tryonFollowUp(text,hasContext=false){
 const photo=/\b(photo|image|picture|pic|selfie|try[ -]?on)\b|போட்டோ|ஃபோட்டோ|படம்/i;
 const missing=/\b(vara\s*l[ae]?|varala|varalai|varalae|varla|not\s+(?:come|coming|show(?:ing)?|load(?:ing)?|generated|received)|never\s+(?:came|showed)|no\s+(?:photo|image|preview)|missing|stuck|failed|what happened)\b|வரல|வரவில்லை|வரலையே|காணவில்லை|காட்டல/i;
 return (photo.test(text)&&missing.test(text))||(hasContext&&/^what happened[?!. ]*$|^என்ன ஆச்சு[?!. ]*$/i.test(text.trim()));
}
async function availability(){
 const res=await fetch('/api/tryon-status?availability=1',{cache:'no-store',signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw Error('status unavailable');
 return res.json();
}
const unavailableTa='இந்த preview-ல photo generation இன்னும் enable ஆகல. அதனால try-on படம் வராது. உங்க photo image provider-க்கு அனுப்பப்படல.';
const unavailableEn='Photo generation is not enabled in this preview, so a try-on image will not appear. No photo was sent to the image provider.';
export function mount(log,form){
 const tools=el('div');tools.className='sl-vton-tools';
 const launch=el('button','Try on a combo');launch.type='button';tools.append(launch);form.before(tools);
 const style=el('style','.sl-vton-tools{padding:3px 9px}.sl-vton-tools button,.sl-vton-controls button{border:1px solid #d4c8ad;border-radius:9px;padding:6px 9px;background:#f5ecd9;color:#29231a}.sl-vton-controls{display:grid;gap:7px}.sl-vton-controls img{width:100%;max-width:380px;border-radius:9px}.sl-vton-controls input{max-width:100%}');document.head.append(style);
 let controller,photoURL,panel,phase='idle';
 const hasContext=()=>phase!=='idle';
 async function explainStatus(text,reply){
  const ta=/[\u0B80-\u0BFF]|varala|vara\s*l|varla|panna/i.test(text);
  if(phase==='processing'){reply(ta?'உங்க try-on படம் உருவாகிட்டு இருக்கு; இதே chat-ல வரும்.':'Your try-on is still generating. It will appear in this chat when ready.');return}
  if(phase==='ready'){reply(ta?'Preview இந்த chat-ல தயாரா இருக்கு.':'Your preview is ready in this chat.');return}
  try{
   const on=await availability();
   if(!on.enabled){reply(ta?unavailableTa:unavailableEn);return}
   if(phase==='failed'){reply(ta?'முந்தைய try-on முடியல. மீண்டும் முயற்சி செய்ய Try on a combo அழுத்துங்க.':'The last try-on did not finish. Use Try on a combo to retry.');return}
   reply(ta?'இப்போ active try-on இல்லை. Try on a combo அழுத்தி ஒரு combo select பண்ணுங்க.':'No try-on is running. Tap Try on a combo to select a combo and start.');
  }catch{reply(ta?'இப்போ try-on status-ஐ verify பண்ண முடியல. கொஞ்ச நேரம் கழிச்சு மீண்டும் முயற்சி பண்ணுங்க.':'I could not check try-on status. Please try again shortly.');}
 }
 function close(){
  controller?.abort();controller=null;phase='idle';
  if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;
  if(panel){panel.querySelectorAll('input').forEach(i=>{if(i.type==='file')i.value=''});panel.remove();panel=null}
 }
 function scroll(){log.scrollTop=log.scrollHeight}
 function open(question=''){
  close();phase='selecting';panel=el('section');panel.className='sl-ai-msg assistant sl-vton-controls';log.append(panel);
  const ta=/[\u0B80-\u0BFF]/.test(question);
  const exact=colourWords.find(([,re])=>re.test(question));
  const all=window.__SL_TRYON_CATALOG?.();
  const combos=all?.filter(c=>!exact||c.colours.some(x=>exact[1].test(x))).slice(0,3);
  if(!all){panel.append(el('p',ta?'Stock இன்னும் load ஆகுது. கொஞ்சம் கழிச்சு திரும்ப முயற்சி பண்ணுங்க.':'The catalogue is still loading. Please try again.'));scroll();return}
  if(!combos.length){panel.append(el('p',ta?'இந்த colour-ல stock உள்ள combo உறுதியாகக் கிடைக்கல.':'No in-stock combo matches that request. Ask for another colour.'));scroll();return}
  panel.append(el('p',ta?'உங்க மேல shirt + pant எப்படி இருக்கும்னு பார்க்க combo select பண்ணுங்க. Photo கட்டாயமில்லை.':'Pick an in-stock combo to preview the shirt and pants. A photo is optional.'));
  for(const c of combos){const b=el('button',c.name+' · '+cash(c.price));b.type='button';b.onclick=()=>upload(c);panel.append(b)}
  scroll();
 }
 async function upload(c){
  close();phase='checking';panel=el('section');panel.className='sl-ai-msg assistant sl-vton-controls';log.append(panel);
  const current=panel;current.append(el('p','Checking try-on availability…'));scroll();
  let on;try{on=await availability()}catch{if(panel===current)current.replaceChildren(el('p','Try-on status could not be checked. Try again shortly.'));phase='failed';return}
  if(panel!==current)return;
  if(!on.enabled||!on.auth){current.replaceChildren(el('p',unavailableEn));phase='disabled';return}
  if(previewSession?.origin!==on.auth.url||previewSession.until<=Date.now()){
   previewSession=null;showSignIn(c,current,on.auth);return;
  }
  showUpload(c,current);
 }
 function showSignIn(c,current,config){
  current.replaceChildren();phase='sign_in';
  const f=el('form');f.className='sl-vton-controls';
  const email=el('input');email.type='email';email.required=true;email.setAttribute('aria-label','Preview email');email.autocomplete='username';email.placeholder='Preview email';
  const pw=el('input');pw.type='password';pw.required=true;pw.setAttribute('aria-label','Preview password');pw.autocomplete='current-password';pw.placeholder='Preview password';
  const go=el('button','Sign in to try-on preview');go.type='submit';
  const cancel=el('button','Cancel');cancel.type='button';cancel.onclick=close;
  const hint=el('p');hint.setAttribute('role','status');
  f.append(el('p','Use the separate preview test account. Do not enter your live-store admin password.'),email,pw,go,cancel,hint);current.append(f);scroll();
  f.onsubmit=async e=>{
   e.preventDefault();if(controller)return;
   const ctl=new AbortController();controller=ctl;go.disabled=true;
   let password=pw.value;pw.value='';
   try{
    const session=await signInPreview(config,email.value.trim(),password,ctl.signal);
    if(ctl.signal.aborted||panel!==current)return;
    previewSession=session;f.reset();showUpload(c,current);
   }catch(x){if(!ctl.signal.aborted)hint.textContent=x.message||'Preview sign-in failed.'}
   finally{password='';if(controller===ctl)controller=null;go.disabled=false;}
  };
 }
 function showUpload(c,current){
  current.replaceChildren();phase='awaiting_photo';
  const f=el('form');f.className='sl-vton-controls';
  const pic=el('input');pic.type='file';pic.accept='image/jpeg,image/png,image/webp';pic.required=true;pic.setAttribute('aria-label','Full-body photo');
  const label=el('label');const consent=el('input');consent.type='checkbox';consent.required=true;
  label.append(consent,document.createTextNode(' I consent to sending my photo to FitRoom for this preview. ShafLivs does not save image files in its database.'));
  const submit=el('button','Generate shirt + pant preview'),cancel=el('button','Cancel'),status=el('p');submit.type='submit';cancel.type='button';cancel.onclick=close;status.setAttribute('role','status');
  f.append(el('strong',c.name),el('p','Choose a clear, front-facing full-body photo of yourself.'),pic,label,submit,cancel,status);panel.append(f);scroll();
  f.onsubmit=async e=>{
   e.preventDefault();if(controller||!consent.checked)return;
   const ctl=new AbortController();controller=ctl;const signal=ctl.signal;
   submit.disabled=true;const id=crypto.randomUUID(),query='/api/tryon-status?job_id='+id;
   try{
    await getToken();
    const blob=await imageFile(pic.files?.[0]);if(signal.aborted)return;
    const fd=new FormData();fd.append('request_id',id);fd.append('combo_id',c.id);fd.append('consent','yes');fd.append('photo',blob,'model.jpg');pic.value='';
    phase='processing';status.textContent='Stitching your combo, please wait 15-20 seconds…';
    let started;try{started=await parsed(await request('/api/tryon-start',{method:'POST',body:fd},signal))}finally{fd.delete('photo')}
    if(started.job_id!==id)throw Error('Could not match the try-on job.');
    const deadline=Date.now()+120000;
    while(!signal.aborted&&Date.now()<deadline){
     await wait(3000);if(signal.aborted)return;
     const response=await request(query,{},signal);
     if([429,502,503].includes(response.status)){await wait(6000);continue}
     const s=await parsed(response);
     if(s.status==='failed')throw Error('Try-on failed. Please try a clearer photo.');
     if(s.status!=='completed'){if(s.progress)status.textContent='Stitching your combo… '+s.progress+'%';continue}
     if(s.result_url!==query+'&image=1')throw Error('Invalid preview link.');
     const asset=await request(s.result_url,{},signal);
     if(!asset.ok||!/^image\/(jpeg|png|webp)\b/i.test(asset.headers.get('Content-Type')||''))throw Error('The preview could not be loaded.');
     const output=await asset.blob();if(signal.aborted)return;
     photoURL=URL.createObjectURL(output);const img=el('img');img.src=photoURL;img.alt=c.name+' AI style preview';
     const clear=el('button','Clear preview');clear.type='button';clear.onclick=close;
     phase='ready';panel.replaceChildren(img,el('p','AI style preview of the shirt and pants only. Not a fit or exact colour guarantee.'),clear);
     const link=el('a','View combo in store');link.href='#/combo/'+encodeURIComponent(c.id);panel.append(link);scroll();return;
    }
    if(!signal.aborted){phase='failed';status.textContent='This is taking longer than expected. No order was placed.';}
   }catch(x){if(!signal.aborted){phase='failed';status.textContent=x.message||'Try-on temporarily unavailable.'}}
   finally{if(controller===ctl)controller=null;submit.disabled=false;pic.value='';}
  };
 }
 launch.onclick=()=>open();window.addEventListener('pagehide',()=>{previewSession=null;close()});
 return {open,close,hasContext,explainStatus,isFollowUp:tryonFollowUp};
}
