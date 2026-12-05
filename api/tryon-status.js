import {uuid,json,fail,protect,ready,auth,db,own,provider,remote,result,previewAuthConfig} from '../lib/vton.mjs';
export default {fetch:protect(async req=>{
 if(req.method!=='GET')return json({error:'method_not_allowed'},405,{Allow:'GET'});
 const q=new URL(req.url).searchParams;
 if(q.get('availability')==='1'){
  try{ready();return json({enabled:true,auth:previewAuthConfig()});}catch{return json({enabled:false});}
 }
 ready();const user=await auth(req),id=q.get('job_id')||'',image=q.get('image')==='1';
 if(!uuid.test(id))throw fail(400,'invalid_job');
 const [j]=await db('vton_jobs',{...own(id,user),select:'status,result_url,provider_task_id,expires_at'});
 if(!j)throw fail(404,'job_not_found');if(Date.parse(j.expires_at)<=Date.now())throw fail(410,'preview_expired');
 if(image&&j.status!=='completed')throw fail(409,'preview_not_ready');
 if(!image&&j.status!=='pending')return json({status:j.status,result_url:j.result_url});
 if(!j.provider_task_id)return json({status:'pending'});
 const p=await provider('/'+encodeURIComponent(j.provider_task_id));
 if(p.task_id!==j.provider_task_id)throw fail(502,'invalid_provider_task');
 if(image){
  if(p.status!=='COMPLETED'||!p.download_signed_url)throw fail(410,'preview_unavailable');
  return result(await remote(p.download_signed_url,'VTON_RESULT_HOSTS',4*1024**2));
 }
 if(p.status==='FAILED'){
  await db('vton_jobs',{...own(id,user),status:'eq.pending'},'PATCH',{status:'failed',failure_code:'generation_failed'});return json({status:'failed'});
 }
 if(p.status==='COMPLETED'&&p.download_signed_url){
  const result_url='/api/tryon-status?job_id='+id+'&image=1';
  await db('vton_jobs',{...own(id,user),status:'eq.pending'},'PATCH',{status:'completed',result_url});return json({status:'completed',result_url});
 }
 if(!['CREATED','PROCESSING'].includes(p.status))throw fail(502,'invalid_provider_status');
 return json({status:'pending',progress:Math.max(0,Math.min(99,Number(p.progress)||0))});
})};
