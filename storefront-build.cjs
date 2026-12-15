/* Static site build. All browser backend settings are publishable. */
const fs=require("node:fs"),path=require("node:path");
const output="store-dist",project="epzxhhoqplxdkpgtdsjt";
fs.rmSync(output,{recursive:true,force:true});fs.mkdirSync(output);
const names=fs.readdirSync(".").filter(n=>n==="media"||/\.(?:html|js|webp|jpg|jpeg|png|svg|ico|css|webmanifest)$/i.test(n));
function copy(p){
 const f=fs.lstatSync(p),dest=path.join(output,p);
 if(f.isDirectory()){fs.mkdirSync(dest,{recursive:true});for(const n of fs.readdirSync(p))copy(path.join(p,n));return;}
 if(!f.isFile())throw Error("Unexpected file type: "+p);
 fs.mkdirSync(path.dirname(dest),{recursive:true});
 if(!/\.(html|js|json|css|webmanifest)$/i.test(p)){fs.copyFileSync(p,dest);return;}
 let s=fs.readFileSync(p,"utf8");
 const refs=[...s.matchAll(/https:\/\/([a-z0-9]{20})\.(?:storage\.)?supabase\.co/g)];
 if(refs.some(m=>m[1]!==project))throw Error("Unexpected Supabase target in "+p);
 if(process.env.VERCEL_ENV==="preview" && /\.html$/i.test(p)){
  s=s.replace(/<head(\s[^>]*)?>/i,m=>m+'<meta name="robots" content="noindex, nofollow">');
  if(p==="index.html")s=s.replace(/<body(\s[^>]*)?>/i,m=>m+'<div role="status" style="position:fixed;z-index:2147483647;right:8px;top:8px;padding:4px 8px;border-radius:6px;background:#163856;color:white;font:600 11px system-ui;pointer-events:none">TEST PREVIEW</div>');
 }
 fs.writeFileSync(dest,s);
}
for(const n of names)copy(n);
if(!fs.existsSync(path.join(output,"index.html")))throw Error("Storefront output missing");
console.log("Verified ShafLivs static build against its current Supabase project.");
