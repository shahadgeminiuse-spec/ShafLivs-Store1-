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
  if(p==="index.html"){
   const edits={
    "sl-champagne-silk-storefront":{
     "#FBF4E6":"#F2FFFE","#1E1711":"#102B30","#E5C484":"#A8E6E3","#6E5840":"#2C5056","#16120E":"#102A30",
     "#FFFBF3":"#F3FEFD","#FAF4E8":"#85CED1","#F1E0C2":"#CCEEEB","#E8CFA3":"#85CED1",
     "#241C16":"#164851","#120E0B":"#102B30","#DFBE82":"#BDF1EC","#B88B44":"#78C8CC",
     "#211A13":"#15464D","#231B14":"#153A42","#E5D4BA":"#C9E6E4","#B49465":"#66A7AE","#785220":"#285E67",
     "188,148,86":"83,151,159","153,110,45":"55,126,133","68,46,18":"22,70,76","255,251,243":"246,255,254",
     "255,252,245":"250,255,255","236,211,166":"160,223,222","214,177,112":"127,199,204","255,240,211":"225,255,254",
     "255,249,230":"230,255,253","30,23,17":"15,42,48"
    },
    "sl-luxe-loading-icon-polish":{
     "#EFDFC2":"#C8E9E7","#F5E6CB":"#D9F2F0","#FFFAEF":"#F5FFFD","#E5C484":"#9CDEDF",
     "#F0D49E":"#D0F5F2","#FFFBF3":"#F3FEFD","#F3E2C4":"#CDECEA","#FFF6E3":"#EDFBF9",
     "#624B2E":"#2D5D63","#6E4A22":"#20515A","188,148,86":"83,151,159","92,61,20":"26,83,87","79,44,12":"12,62,69","214,177,112":"127,199,204"
    }
   };
   for(const [id,map] of Object.entries(edits)){
    const start=s.indexOf('<style id="'+id+'">');
    const finish=s.indexOf("</style>",start);
    if(start<0||finish<0)throw Error("Missing storefront palette block: "+id);
    let css=s.slice(start,finish);
    for(const [from,to] of Object.entries(map))css=css.split(from).join(to);
    if(id==="sl-champagne-silk-storefront")css=css.replace(/--sl-silk:[^;]+;/,"--sl-silk:#85CED1;");
    s=s.slice(0,start)+css+s.slice(finish);
   }
  }
  if(p==="index.html")s=s.replace(/<body(\s[^>]*)?>/i,m=>m+'<div role="status" style="position:fixed;z-index:2147483647;right:8px;top:8px;padding:4px 8px;border-radius:6px;background:#163856;color:white;font:600 11px system-ui;pointer-events:none">AQUA SPLASH · #85CED1</div>');
 }
 fs.writeFileSync(dest,s);
}
for(const n of names)copy(n);
if(!fs.existsSync(path.join(output,"index.html")))throw Error("Storefront output missing");
console.log("Verified ShafLivs static build against its current Supabase project.");
