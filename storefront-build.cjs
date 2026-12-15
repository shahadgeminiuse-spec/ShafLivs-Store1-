/* ShafLivs storefront build for the new backend. The browser only receives the publishable key. */
const fs = require("node:fs");
const path = require("node:path");
const oldRef = "acxhrvrnemkpgzrozlqd";
const newRef = "epzxhhoqplxdkpgtdsjt";
const env = process.env;
const base = "https://" + newRef + ".supabase.co";
const key = "sb_publishable_d9HdIMcXLTX9bUJNkEfUmQ_8SokaDDg";
if (base !== "https://" + newRef + ".supabase.co" ||
    !/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key || "")) {
  throw new Error("Invalid storefront configuration for the new project");
}
const mediaMap = {
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/126482f8-85db-4fe0-94a2-7f738a0a9010/a6ef5740-76c0-4b6b-8171-db63e80dacc6.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301946/shaflivs-store/product-images/products/126482f8-85db-4fe0-94a2-7f738a0a9010/a6ef5740-76c0-4b6b-8171-db63e80dacc6-9a78734d.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/40ff016e-e5fe-446c-8ed6-10cab11c7b0e/4472a845-2071-4a71-858a-b024c5455aa8.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301730/shaflivs-store/product-images/products/40ff016e-e5fe-446c-8ed6-10cab11c7b0e/4472a845-2071-4a71-858a-b024c5455aa8-ce913cc7.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/40ff016e-e5fe-446c-8ed6-10cab11c7b0e/bf8bf6ff-a9a6-4382-8411-df9e170258da.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301792/shaflivs-store/product-images/products/40ff016e-e5fe-446c-8ed6-10cab11c7b0e/bf8bf6ff-a9a6-4382-8411-df9e170258da-0da0f69d.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/44315a2d-8616-487a-a6d6-d0a2913f3afa/62925dff-0800-4a91-8ebd-08c233e4fcb5.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301932/shaflivs-store/product-images/products/44315a2d-8616-487a-a6d6-d0a2913f3afa/62925dff-0800-4a91-8ebd-08c233e4fcb5-a909a800.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/7d480a92-d255-46bb-9b16-7127dd582601/0db2f15b-c916-4586-8b08-4c3012daa7a2.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301928/shaflivs-store/product-images/products/7d480a92-d255-46bb-9b16-7127dd582601/0db2f15b-c916-4586-8b08-4c3012daa7a2-1d6853f0.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/89c2751c-26dc-4883-9381-274be34ea681/3ad8858c-c9e3-49b2-972e-813fc12b4c63.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797302020/shaflivs-store/product-images/products/89c2751c-26dc-4883-9381-274be34ea681/3ad8858c-c9e3-49b2-972e-813fc12b4c63-32b2e6ab.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/a85f46f6-d498-4261-823e-7a36338fd6e3/f07e6069-420a-4718-87d6-d0f6b3ce09b0.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797302012/shaflivs-store/product-images/products/a85f46f6-d498-4261-823e-7a36338fd6e3/f07e6069-420a-4718-87d6-d0f6b3ce09b0-e2e1d9c8.webp",
  "https://acxhrvrnemkpgzrozlqd.supabase.co/storage/v1/object/public/product-images/products/e5547ab7-f946-4eff-9fcf-b3af906abe5f/0fb63e02-3e61-46d7-8a63-34d15fdaad57.jpg": "https://res.cloudinary.com/y7synddw/image/upload/v1797301950/shaflivs-store/product-images/products/e5547ab7-f946-4eff-9fcf-b3af906abe5f/0fb63e02-3e61-46d7-8a63-34d15fdaad57-1eaca8dd.webp"
};
const stageGuard = '<script>(()=>{const f=window.fetch.bind(window);window.fetch=(input,init)=>{let u;try{u=new URL(typeof input==="string"||input instanceof URL?input:input.url,location.href)}catch{return f(input,init)}if((u.hostname==="epzxhhoqplxdkpgtdsjt.supabase.co"||u.hostname==="epzxhhoqplxdkpgtdsjt.storage.supabase.co")&&u.pathname.startsWith("/storage/v1/"))return Promise.resolve(new Response(JSON.stringify({error:"Admin media uploads are temporarily paused until the Cloudinary uploader is connected"}),{status:409,headers:{"Content-Type":"application/json"}}));return f(input,init)}})();</script>';
const out = "store-dist";
fs.rmSync(out,{recursive:true,force:true}); fs.mkdirSync(out);
const copyNames = fs.readdirSync(".").filter(n=>n==="media" || /\.(?:html|webp|jpg|jpeg|png|svg|ico|css|js|webmanifest)$/i.test(n));
let configCount=0, swapped=0;
function walk(p){
  const stat=fs.lstatSync(p);
  const dest=path.join(out,p);
  if(stat.isDirectory()){fs.mkdirSync(dest,{recursive:true});for(const name of fs.readdirSync(p))walk(path.join(p,name));return;}
  if(!stat.isFile())throw new Error("Unexpected storefront file type: "+p);
  fs.mkdirSync(path.dirname(dest),{recursive:true});
  if(!/\.(?:html|js|json|css|webmanifest)$/i.test(p)){fs.copyFileSync(p,dest);return;}
  let t=fs.readFileSync(p,"utf8");
  for(const u of Object.keys(mediaMap)){t=t.replaceAll(u,()=>{swapped++;return mediaMap[u];});}
  if(/https:\/\/acxhrvrnemkpgzrozlqd\.supabase\.co\/storage\/v1\//.test(t))throw new Error("Missing verified Cloudinary mapping in "+p);
  t=t.replaceAll(oldRef,newRef);
  t=t.replace(/sb_publishable_[A-Za-z0-9_-]+/g,()=>{configCount++;return key;});
  if(p==="index.html"||p==="approve.html")t=t.replace(/<head(\s[^>]*)?>/i,m=>m+stageGuard);
  if(env.VERCEL_ENV==="preview"&&(p==="index.html"||p==="approve.html"))t=t.replace(/<head(\s[^>]*)?>/i,m=>m+'<meta name="robots" content="noindex, nofollow">');
  if(p==="index.html" && env.VERCEL_ENV==="preview"){t=t.replace(/<body(\s[^>]*)?>/i,m=>m+'<div role="status" style="position:fixed;z-index:2147483647;right:8px;top:8px;padding:4px 8px;border-radius:6px;background:#163856;color:white;font:600 11px system-ui;pointer-events:none">TEST PREVIEW</div>');}
  if(t.includes(oldRef))throw new Error("Legacy project reference left in "+p);
  fs.writeFileSync(dest,t);
}
for(const name of copyNames)walk(name);
if(configCount<4||swapped<14||!fs.existsSync(path.join(out,"index.html")))throw new Error("Missing expected storefront configuration or media substitutions");
console.log("ShafLivs build verified: "+configCount+" public client initializations; "+swapped+" embedded media URLs moved off Supabase Storage.");
