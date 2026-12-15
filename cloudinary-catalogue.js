/* Signed, direct-to-Cloudinary catalogue uploads. No storage fallback. */
(() => {
 "use strict";
 const CLOUD="y7synddw", cap={image:2*1024*1024,video:45*1024*1024};
 const edge="shaflivs-cloudinary-catalogue-sign";
 function isCloudinaryCatalogueUrl(input) {
   try { const u=new URL(input); return u.protocol==="https:"&&u.hostname==="res.cloudinary.com"&&!u.port&&!u.username&&!u.password&&/^\/y7synddw\/(?:image|video)\/upload\/v\d+\/shaflivs-store\/[A-Za-z0-9_./-]+\.(?:webp|jpe?g|png|mp4|webm)$/i.test(u.pathname)&&!u.search&&!u.hash; } catch {return false;}
 }
 async function optimize(file) {
   if (file.type==="image/webp"&&file.size<=350*1024) return file;
   const url=URL.createObjectURL(file);
   try {
     const img=await new Promise((resolve,reject)=>{
       const e=new Image();e.onload=()=>resolve(e);e.onerror=()=>reject(new Error("Choose a JPEG, PNG or WebP photo the phone can open."));e.src=url;
     });
     if(!img.naturalWidth||!img.naturalHeight)throw new Error("Cannot read this photo.");
     const ratio=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));
     const c=document.createElement("canvas");
     c.width=Math.max(1,Math.round(img.naturalWidth*ratio)); c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
     const x=c.getContext("2d");
     if(!x)throw new Error("Photo compression is not available on this browser.");
     x.drawImage(img,0,0,c.width,c.height);
     for (const quality of [.85,.77,.69]) {
       const blob=await new Promise(resolve=>c.toBlob(resolve,"image/webp",quality));
       if(blob?.type==="image/webp"&&blob.size>0&&blob.size<=cap.image)
         return new File([blob],"shaflivs.webp",{type:"image/webp"});
     }
     throw new Error("Could not compress this photo below 2 MB. Try a smaller photo.");
   } finally { URL.revokeObjectURL(url); }
 }
 async function directUpload(db,kind,owner,file,status) {
   if(!(file instanceof File)||file.size<=0)throw new Error("Choose a file to upload.");
   const isPhoto=kind.endsWith("-photo");
   const role=isPhoto?"image":"video";
   if(isPhoto&&(!file.type.startsWith("image/")||file.size>20*1024*1024))throw new Error("Choose an image under 20 MB.");
   if(!isPhoto&&(!["video/mp4","video/webm"].includes(file.type)||file.size>cap.video))throw new Error("Choose MP4 or WebM under 45 MB. Compress larger videos first.");
   if(status)status.textContent=isPhoto?"Optimizing photo…":"Preparing secure upload…";
   const payload=isPhoto?await optimize(file):file;
   const {data,error}=await db.functions.invoke(edge,{body:{kind,owner:owner||null,bytes:payload.size,mime:payload.type}});
   if(error||!data) {
     let detail;
     try{detail=await error?.context?.clone().json();}catch{}
     throw new Error(detail?.error||"Cloudinary could not start the upload. Check your admin sign-in and try again.");
   }
   const endpoint="https://api.cloudinary.com/v1_1/"+CLOUD+"/"+role+"/upload";
   if(data.upload_url!==endpoint||data.resource_type!==role||typeof data.public_id!=="string"||!data.public_id.startsWith("shaflivs-store/")||
      data.fields?.public_id!==data.public_id||data.fields?.type!=="upload"||data.fields?.overwrite!=="false"||payload.size>data.max_bytes)throw new Error("Invalid upload permission.");
   const form=new FormData();
   for(const k of ["api_key","timestamp","signature","public_id","type","overwrite","allowed_formats"]){
     if(typeof data.fields[k]!=="string")throw new Error("Incomplete upload permission.");
     form.append(k,data.fields[k]);
   }
   form.append("file",payload,payload.name);
   const asset=await new Promise((resolve,reject)=>{
     const req=new XMLHttpRequest();
     req.open("POST",endpoint);
     req.timeout=180000;
     req.upload.onprogress=e=>{if(status&&e.lengthComputable)status.textContent="Uploading to Cloudinary ("+Math.round(100*e.loaded/e.total)+"%)…";};
     req.onload=()=>{let body;try{body=JSON.parse(req.responseText);}catch{}if(req.status>=200&&req.status<300&&body)resolve(body);else reject(new Error("Cloudinary upload failed. Check the file or account limits."));};
     req.onerror=()=>reject(new Error("Connection dropped during Cloudinary upload."));
     req.ontimeout=()=>reject(new Error("Cloudinary upload timed out."));
     req.send(form);
   });
   if(asset.public_id!==data.public_id||asset.resource_type!==role||!isCloudinaryCatalogueUrl(asset.secure_url))throw new Error("Cloudinary did not return the expected file.");
   return asset.secure_url;
 }

 async function uploadPrivateReel(db,file,onProgress){
   if(!(file instanceof File)||file.type!=="video/mp4"||file.size<1||file.size>20*1024*1024)throw Error("Choose an MP4 under 20 MB.");
   const endpoint="https://api.cloudinary.com/v1_1/"+CLOUD+"/video/upload";
   const sign=await db.functions.invoke("social-reel-upload",{body:{action:"sign",bytes:file.size,mime:file.type}});
   if(sign.error||!sign.data) {
     let why;try{why=(await sign.error?.context?.clone().json())?.error}catch{}
     throw Error(why||"Private Reel upload is not available yet.");
   }
   const h=sign.data;
   if(h.upload_url!==endpoint||typeof h.public_id!=="string"||!h.public_id.startsWith("shaflivs-store/private-reels/reels/")||
      h.fields?.type!=="authenticated"||h.fields?.overwrite!=="false"||h.fields.public_id!==h.public_id||file.size>h.max_bytes)throw Error("Invalid Reel authorization.");
   const form=new FormData();
   for(const k of ["api_key","timestamp","signature","public_id","type","overwrite","allowed_formats"]){
     if(typeof h.fields[k]!=="string")throw Error("Incomplete Reel authorization.");
     form.append(k,h.fields[k]);
   }
   form.append("file",file,file.name);
   const result=await new Promise((resolve,reject)=>{
     const req=new XMLHttpRequest();req.open("POST",endpoint);req.timeout=180000;
     req.upload.onprogress=e=>{if(e.lengthComputable&&onProgress)onProgress(Math.round(e.loaded*100/e.total));};
     req.onload=()=>{let d;try{d=JSON.parse(req.responseText)}catch{};if(req.status>=200&&req.status<300&&d)resolve(d);else reject(Error("Cloudinary rejected this Reel."));};
     req.onerror=()=>reject(Error("Private Reel upload was interrupted."));
     req.ontimeout=()=>reject(Error("Private Reel upload timed out."));
     req.send(form);
   });
   if(result.public_id!==h.public_id||result.type!=="authenticated")throw Error("Unexpected private Reel receipt.");
   const done=await db.functions.invoke("social-reel-upload",{body:{action:"complete",public_id:h.public_id,title:file.name.replace(/\.mp4$/i,"")}});
   if(done.error||!done.data?.success)throw Error("Cloudinary received the Reel, but the draft record could not be confirmed.");
   return done.data;
 }
 window.ShafCloudinaryCatalogue=Object.freeze({upload:directUpload,isUrl:isCloudinaryCatalogueUrl,uploadPrivateReel});
})();
