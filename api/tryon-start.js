import {uuid,cap,json,fail,protect,ready,auth,db,own,provider,mime,remote,filename} from '../lib/vton.mjs';

export default {fetch:protect(async req=>{
 if(req.method!=='POST')return json({error:'method_not_allowed'},405,{Allow:'POST'});
 ready();
 if(req.headers.get('origin')!==new URL(req.url).origin)throw fail(403,'wrong_origin');
 const user=await auth(req);
 if(!/^multipart\/form-data;/i.test(req.headers.get('content-type')||''))throw fail(415,'multipart_required');
 if(Number(req.headers.get('content-length'))>cap+65536)throw fail(413,'photo_too_large');
 let f;try{f=await req.formData()}catch{throw fail(400,'invalid_upload')}
 const id=f.get('request_id'),combo=f.get('combo_id'),photo=f.get('photo');
 if(typeof id!=='string'||!uuid.test(id)||typeof combo!=='string'||!uuid.test(combo))throw fail(400,'invalid_request');
 if(f.get('consent')!=='yes')throw fail(400,'consent_required');
 if(!(photo instanceof Blob)||!photo.size||photo.size>cap)throw fail(413,'photo_missing_or_too_large');
 const b=Buffer.from(await photo.arrayBuffer());if(mime(b)!=='image/jpeg')throw fail(415,'jpeg_required');
 const [[kit],[refs]]=await Promise.all([
  db('combo_kits',{id:'eq.'+combo,is_active:'eq.true',select:'id'}),
  db('vton_combo_refs',{combo_id:'eq.'+combo,select:'shirt_image_url,pant_image_url'})
 ]);
 if(!kit||!refs)throw fail(404,'combo_tryon_unavailable');
 const reservation=await db('rpc/reserve_vton_job',{},'POST',{p_job:id,p_session:user,p_combo:combo});
 if(reservation.outcome==='limited')throw fail(429,'tryon_limit_reached');
 if(reservation.outcome==='conflict')throw fail(409,'request_conflict');
 if(reservation.outcome==='existing')return json({job_id:id,status:reservation.status},202);
 if(reservation.outcome!=='created')throw fail(503,'tryon_unavailable');
 let task;
 try{
  const [shirt,pants]=await Promise.all([remote(refs.shirt_image_url,'VTON_CATALOG_HOSTS',cap),remote(refs.pant_image_url,'VTON_CATALOG_HOSTS',cap)]);
  const out=new FormData();out.append('cloth_type','combo');out.append('hd_mode','false');
  out.append('model_image',new Blob([b],{type:'image/jpeg'}),'model.jpg');
  out.append('cloth_image',shirt,filename('shirt',shirt));out.append('lower_cloth_image',pants,filename('pants',pants));
  task=await provider('','POST',out);
  if(typeof task.task_id!=='string'||!task.task_id||task.task_id.length>200)throw fail(502,'invalid_provider_task');
 }catch(e){await db('vton_jobs',{...own(id,user),status:'eq.pending'},'PATCH',{status:'failed',failure_code:'start_failed'}).catch(()=>{});throw e}
 await db('vton_jobs',own(id,user),'PATCH',{provider_task_id:task.task_id});
 return json({job_id:id,status:'pending'},202);
})};
