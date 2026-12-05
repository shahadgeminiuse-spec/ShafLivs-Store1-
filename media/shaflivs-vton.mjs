const colourWords=[['green',/\bgreen\b|பச்சை/i],['red',/\bred\b|சிவப்பு/i],['white',/\bwhite\b|வெள்ளை/i],['black',/\bblack\b|கருப்பு/i],['blue',/\bblue\b|நீலம்/i],['navy',/\bnavy\b/i],['teal',/\bteal\b/i],['olive',/\bolive\b/i],['beige',/\bbeige\b/i]];
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const cash=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function getToken(){
 const auth=window.__SL_DB?.auth;
 if(auth){const t=(await auth.getSession()).data?.session?.access_token;if(t)return t}
 const ref=new URL(window.__SL_SB.url).hostname.split('.')[0];
 let data;try{data=JSON.parse(localStorage.getItem('sb-'+ref+'-auth-token')||'null')}catch{}
 if(!data?.access_token||data.expires_at*1000<=Date.now())throw Error('Sign in to ShafLivs on this preview before generating.');
 return data.access_token;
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
export function mount(log,form){
 const tools=el('div');tools.className='sl-vton-tools';
 const launch=el('button','Try on a combo');launch.type='button';tools.append(launch);form.before(tools);
 const style=el('style','.sl-vton-tools{padding:3px 9px}.sl-vton-tools button,.sl-vton-controls button{border:1px solid #d4c8ad;border-radius:9px;padding:6px 9px;background:#f5ecd9;color:#29231a}.sl-vton-controls{display:grid;gap:7px}.sl-vton-controls img{width:100%;max-width:380px;border-radius:9px}.sl-vton-controls input{max-width:100%}');document.head.append(style);
 let controller,photoURL,panel;
 function close(){
  controller?.abort();controller=null;
  if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;
  if(panel){panel.querySelectorAll('input').forEach(i=>{if(i.type==='file')i.value=''});panel.remove();panel=null}
 }
 function scroll(){log.scrollTop=log.scrollHeight}
 function open(question=''){
  close();panel=el('section');panel.className='sl-ai-msg assistant sl-vton-controls';log.append(panel);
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
 function upload(c){
  close();panel=el('section');panel.className='sl-ai-msg assistant sl-vton-controls';log.append(panel);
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
    status.textContent='Stitching your combo, please wait 15-20 seconds…';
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
     panel.replaceChildren(img,el('p','AI style preview of the shirt and pants only. Not a fit or exact colour guarantee.'),clear);
     const link=el('a','View combo in store');link.href='#/combo/'+encodeURIComponent(c.id);panel.append(link);scroll();return;
    }
    if(!signal.aborted)status.textContent='This is taking longer than expected. No order was placed.';
   }catch(x){if(!signal.aborted)status.textContent=x.message||'Try-on temporarily unavailable.'}
   finally{if(controller===ctl)controller=null;submit.disabled=false;pic.value='';}
  };
 }
 launch.onclick=()=>open();window.addEventListener('pagehide',close);
 return {open,close};
}
