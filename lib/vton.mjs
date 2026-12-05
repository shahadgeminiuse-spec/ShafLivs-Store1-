const cfg=()=>process.env;
export const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const cap=3*1024**2;
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
export const json=(value,status=200,extra={})=>Response.json(value,{status,headers:{...headers,...extra}});
export const fail=(status,code)=>Object.assign(new Error(code),{status});
export const protect=fn=>async req=>{try{return await fn(req)}catch(e){const status=e.status||503;return json({error:e.status?e.message:'temporarily_unavailable'},status,status===429||status===503?{'Retry-After':'6'}:{})}};
const timed=(u,o={},ms=6500)=>fetch(u,{...o,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(ms)});
export function previewAuthConfig(){
 const url=cfg().SUPABASE_URL, key=cfg().SUPABASE_ANON_KEY;
 let u;try{u=new URL(url);}catch{throw fail(503,'preview_auth_unavailable')}
 if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(u.origin)||u.origin!==url||
    u.hostname==='acxhrvrnemkpgzrozlqd.supabase.co')throw fail(503,'preview_auth_unavailable');
 let isPublic=typeof key==='string'&&key.startsWith('sb_publishable_');
 if(!isPublic&&typeof key==='string'){
  try{isPublic=key.split('.').length===3&&JSON.parse(Buffer.from(key.split('.')[1],'base64url')).role==='anon'}catch{}
 }
 if(!isPublic)throw fail(503,'preview_auth_unavailable');
 return {url,key};
}
export function ready(){
 if(cfg().VERCEL_ENV!=='preview'||cfg().VTON_ENABLED!=='true'||cfg().VTON_PROVIDER_PRIVACY_VERIFIED!=='true'||!['FITROOM_API_KEY','SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','VTON_CATALOG_HOSTS','VTON_RESULT_HOSTS'].every(k=>cfg()[k]))throw fail(503,'tryon_not_enabled');
 previewAuthConfig();
}
export async function auth(req){
 const Authorization=req.headers.get('authorization');
 if(!/^Bearer [\w.-]+$/i.test(Authorization||''))throw fail(401,'sign_in_required');
 const r=await timed(cfg().SUPABASE_URL+'/auth/v1/user',{headers:{Authorization,apikey:cfg().SUPABASE_ANON_KEY}});
 if([401,403].includes(r.status))throw fail(401,'sign_in_required');
 if(!r.ok)throw fail(503,'auth_unavailable');
 const u=await r.json();
 if(!uuid.test(u.id||''))throw fail(401,'sign_in_required');return u.id;
}
export async function db(table,params={},method='GET',body){
 const u=new URL(cfg().SUPABASE_URL+'/rest/v1/'+table);
 for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
 const key=cfg().SUPABASE_SERVICE_ROLE_KEY;
 const r=await timed(u,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!r.ok)throw fail(503,'database_unavailable');return r.status===204?null:r.json();
}
export const own=(id,user)=>({job_id:'eq.'+id,session_id:'eq.'+user});
export async function provider(path,method='GET',body){
 const r=await timed('https://platform.fitroom.app/api/tryon/v2/tasks'+path,{method,body,headers:{'X-API-KEY':cfg().FITROOM_API_KEY}},12000);
 if(r.status===429)throw fail(429,'provider_busy');if([400,422].includes(r.status))throw fail(422,'photo_or_garment_rejected');if(!r.ok)throw fail(502,'provider_unavailable');
 return r.json();
}
export function mime(b){
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
 if(b.length>=12&&b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'image/webp';
 throw fail(415,'unsupported_image');
}
export async function remote(raw,env,max){
 let u;try{u=new URL(raw)}catch{throw fail(502,'invalid_image_url')}
 const hosts=(cfg()[env]||'').split(',').map(x=>x.trim().toLowerCase());
 if(u.protocol!=='https:'||u.port||u.username||u.password||!hosts.includes(u.hostname.toLowerCase()))throw fail(502,'image_host_not_allowed');
 const r=await timed(u,{},9000);if(!r.ok||!r.body)throw fail(502,'image_unavailable');
 const reader=r.body.getReader(),parts=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)throw fail(502,'image_too_large');parts.push(value)}}
 finally{await reader.cancel().catch(()=>{})}
 const b=Buffer.concat(parts,n);return new Blob([b],{type:mime(b)});
}
export const filename=(name,b)=>name+({'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp'}[b.type]);
export const result=(b)=>new Response(b,{headers:{...headers,'Content-Type':b.type}});
