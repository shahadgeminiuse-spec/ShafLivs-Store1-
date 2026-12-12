import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import ShafiMascot, { StorefrontShell } from "../shafi/ShafiMascot";
const cards = [
 ["Dusty Mauve Shirt","SH16-MAU-L","549"],["Black Formal Trousers","PT03-BLK-32","699"],["Black Wallet","WLT-02-BLK",""],["Ice Blue Shirt","SH12-ICE-M","549"],["Sand Beige Trousers","PT05-BGE-32","699"],["Black Buckle Belt","BLT-01-BLK",""]
];
const icons=["M3 11l9-7 9 7v9H3z M9 20v-6h6v6","M3 8h18v12H3z M3 8l3-4h12l3 4 M12 4v16","M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z","M4 8h16l1 13H3z M8 9V6a4 4 0 1 1 8 0v3"];
function Demo(){
 const [open,setOpen]=useState(false);
 const [modelFile,setModelFile]=useState<File | undefined>();
 const [modelUrl,setModelUrl]=useState("");
 const review = new URLSearchParams(location.search).has("review");
 const [ready,setReady]=useState(!review);
 useEffect(()=>{
   if(!modelFile) return;
   const blob=URL.createObjectURL(modelFile);
   setModelUrl(blob);
   return ()=>URL.revokeObjectURL(blob);
 },[modelFile]);
 const jump=(id:string)=>document.getElementById(id)?.scrollIntoView({behavior:"smooth"});
 return <>
  <StorefrontShell scrollerId="shop" mascot={<ShafiMascot heroReady={ready && !!modelUrl} scrollerId="shop" modelUrl={modelUrl} chatOpen={open} onOpenChat={()=>setOpen(true)}/>}
  tabs={["Home","Combos","Products","Bag"].map((t,i)=><button className={"tab tab"+i} key={t} onClick={()=>jump(["top","combos","products","bag"][i])}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d={icons[i]}/></svg>{t}</button>)}>
   <header id="top"><span>SHAF<span className="gold">LIVS</span><small>STORE</small></span>{!modelUrl ? <label className="load">Load 3D model <input aria-label="Load Shafi GLB" type="file" accept=".glb,model/gltf-binary" onChange={e=>setModelFile(e.target.files?.[0])}/></label> : <b>PREVIEW</b>}</header>
   <section className="hero" id="combos">
    {review ? <img src="/preview/hero.jpg" alt="ShafLivs gift combo" onLoad={()=>setReady(true)} onError={()=>setReady(true)}/> : <span className="tile hero-tile">5-IN-1</span>}
    <div><small>THE GIFT EDIT</small><h1>Complete Combo Collection</h1><p>Five essentials. One gift box.</p><button onClick={()=>jump("products")}>Shop combos →</button></div>
   </section>
   <div className="cats">{["Shirts","Trousers","Watches","Wallets","Belts","Combos"].map(n=><button key={n} onClick={()=>jump("products")}>{n}</button>)}</div>
   <section id="products"><div className="sub"><h2>Shop the collection</h2><small>CURATED ESSENTIALS</small></div><div className="cards">{cards.map(([n,f,p])=><article key={f}>{review ? <img src={`/preview/${f}.jpg`} alt={n}/> : <span className="tile" aria-hidden="true" />}<strong>{n}</strong>{p&&<small>₹{p}</small>}</article>)}</div></section>
   <section id="bag" className="sub"><h2>Bag</h2><small>PREVIEW ONLY</small></section>
  </StorefrontShell>
  {open&&<div className="veil" onClick={()=>setOpen(false)}><section className="drawer" role="dialog" aria-label="Shafi AI Stylist" onClick={e=>e.stopPropagation()}><div className="grip"/><div className="drawer-head"><span className="s">S</span><div><strong>Shafi AI Stylist</strong><small>INTERACTION PREVIEW</small></div><button onClick={()=>setOpen(false)} aria-label="Close chat">×</button></div><p lang="ta">வணக்கம்! உங்களுக்கு எந்த மாதிரி காம்போ வேணும்?</p><div className="mockinput">Ask Shafi about an outfit…</div></section></div>}
 </>;
}
createRoot(document.getElementById("root")!).render(<Demo/>);
