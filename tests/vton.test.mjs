import {test} from 'node:test';
import assert from 'node:assert/strict';
import start from '../api/tryon-start.js';
import status from '../api/tryon-status.js';
const id='10000000-0000-0000-0000-000000000001', kit='20000000-0000-0000-0000-000000000001';
const one='30000000-0000-0000-0000-000000000001',two='30000000-0000-0000-0000-000000000002';
const jpg=new Uint8Array([255,216,255,217]), page='https://preview.test';
const header=(u='one')=>({Authorization:'Bearer '+u,Origin:page});
function req(consent='yes'){const f=new FormData();f.append('request_id',id);f.append('combo_id',kit);f.append('consent',consent);f.append('photo',new Blob([jpg],{type:'image/jpeg'}),'photo.jpg');return new Request(page+'/api/tryon-start',{method:'POST',headers:header(),body:f})}
test('single provider combo job, async completion, private bytes, disabled and consent gates',async()=>{
 Object.assign(process.env,{VERCEL_ENV:'preview',VTON_ENABLED:'true',VTON_PROVIDER_PRIVACY_VERIFIED:'true',SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co',SUPABASE_ANON_KEY:'sb_publishable_test',SUPABASE_SERVICE_ROLE_KEY:'test-only',FITROOM_API_KEY:'test-only',VTON_CATALOG_HOSTS:'cat.test',VTON_RESULT_HOSTS:'img.test'});
 let row=null,submits=0,reads=0;const old=globalThis.fetch;
 globalThis.fetch=async(raw,o={})=>{
  const u=new URL(raw),p=u.pathname,m=o.method||'GET';
  if(p==='/auth/v1/user')return Response.json({id:o.headers.Authorization.endsWith('one')?one:two});
  if(u.hostname==='cat.test'||u.hostname==='img.test')return new Response(jpg);
  if(u.hostname==='platform.fitroom.app'){
   if(m==='POST'){
    submits++;
    assert.equal(o.body.get('cloth_type'),'combo');
    for(const k of ['model_image','cloth_image','lower_cloth_image'])assert.ok(o.body.get(k) instanceof Blob);
    assert.notEqual(o.body.get('cloth_image').name,o.body.get('lower_cloth_image').name);
    return Response.json({task_id:'test-job',status:'CREATED'});
   }
   assert.match(p,/test-job$/);reads++;
   return Response.json(reads===1?{task_id:'test-job',status:'PROCESSING',progress:51}:{task_id:'test-job',status:'COMPLETED',download_signed_url:'https://img.test/result'});
  }
  if(p.endsWith('/combo_kits'))return Response.json([{id:kit}]);
  if(p.endsWith('/vton_combo_refs'))return Response.json([{shirt_image_url:'https://cat.test/shirt',pant_image_url:'https://cat.test/pant'}]);
  if(p.endsWith('/reserve_vton_job')){
   if(row)return Response.json({outcome:'existing',status:row.status});
   row={status:'pending',session_id:one,expires_at:new Date(Date.now()+90000).toISOString()};
   return Response.json({outcome:'created'});
  }
  if(p.endsWith('/vton_jobs')){
   const matches=row&&u.searchParams.get('session_id')==='eq.'+row.session_id;
   if(matches&&m==='PATCH')Object.assign(row,JSON.parse(o.body));
   return Response.json(matches?[row]:[]);
  }
  throw Error(u.href);
 };
 try{
  const about=()=>status.fetch(new Request(page+'/api/tryon-status?availability=1'));
  assert.deepEqual(await (await about()).json(),{enabled:true,auth:{url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_publishable_test'}});
  process.env.SUPABASE_URL='https://acxhrvrnemkpgzrozlqd.supabase.co';
  assert.deepEqual(await (await about()).json(),{enabled:false});
  process.env.SUPABASE_URL='https://abcdefghijklmnopqrst.supabase.co';
  process.env.SUPABASE_ANON_KEY='sb_secret_no';
  assert.deepEqual(await (await about()).json(),{enabled:false});
  process.env.SUPABASE_ANON_KEY='sb_publishable_test';
  process.env.VTON_PROVIDER_PRIVACY_VERIFIED='false';assert.equal((await start.fetch(req())).status,503);process.env.VTON_PROVIDER_PRIVACY_VERIFIED='true';
  process.env.VERCEL_ENV='production';assert.equal((await start.fetch(req())).status,503);process.env.VERCEL_ENV='preview';
  assert.equal((await start.fetch(req('no'))).status,400);
  const begin=await start.fetch(req());assert.equal(begin.status,202);assert.equal((await begin.json()).job_id,id);
  assert.equal((await start.fetch(req())).status,202);assert.equal(submits,1);
  const path='/api/tryon-status?job_id='+id;
  const poll=(who='one',suffix='')=>status.fetch(new Request(page+path+suffix,{headers:header(who)}));
  assert.equal((await poll('two')).status,404);
  assert.equal((await (await poll()).json()).progress,51);
  const complete=await (await poll()).json();assert.equal(complete.result_url,path+'&image=1');
  assert.notEqual(row.result_url,'https://img.test/result');
  assert.equal((await poll('two','&image=1')).status,404);
  const img=await poll('one','&image=1');assert.equal(img.status,200);assert.match(img.headers.get('Cache-Control'),/no-store/);
  assert.deepEqual(new Uint8Array(await img.arrayBuffer()),jpg);
 }finally{globalThis.fetch=old}
});

test('photo problem follow-ups route to try-on status, not product search',async()=>{
 const {tryonFollowUp}=await import('../media/shaflivs-vton.mjs');
 for(const q of ['Photo vara la','Ella a photo send panna combo selatuku but varala photo','The try-on image is not showing','படம் வரவில்லை'])assert.equal(tryonFollowUp(q),true,q);
 assert.equal(tryonFollowUp('What happened?',true),true);
 assert.equal(tryonFollowUp('What happened?',false),false);
 for(const q of ['Show me product photos','Price','Green shirt'])assert.equal(tryonFollowUp(q),false,q);
});
