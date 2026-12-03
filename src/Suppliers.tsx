import React,{useEffect,useState} from "react";
type Listing={name:string;city:string;state:string;distance:number;phone?:string;website?:string;source:string;categories:string[];match:boolean};
type Directory={radius:number;found:number;rows:Listing[];warnings:string[]};
export function Suppliers({zip,mode,material}:{zip:string;mode:string;material?:string}){
 const [data,setData]=useState<Directory|null>(null),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 useEffect(()=>{const abort=new AbortController();setData(null);setError("");
 if(!/^\d{5}$/.test(zip))return;
 const timer=setTimeout(async()=>{try{
 const res=await fetch("/api/suppliers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({zip,mode,material}),signal:abort.signal});const value=await res.json();if(!res.ok)throw Error(value.error||"Could not search the supplier directories.");if(!abort.signal.aborted)setData(value)
 }catch(e){if(!abort.signal.aborted)setError(e.message)}},350);
 return ()=>{clearTimeout(timer);abort.abort()}
 },[zip,mode,material,retry]);
 return <section className="panel supplier"><h3>Potential Regional Suppliers — Contact for Confirmation</h3><p role="status">{!/^\d{5}$/.test(zip)?"Enter a project ZIP code to find suppliers.":error||(!data?"Searching published supplier directories near "+zip+"…":data.rows.length+" location"+(data.rows.length===1?"":"s")+" shown"+(data.found>data.rows.length?" of "+data.found+" found":"")+" within "+data.radius+" miles of "+zip+".")}</p>{data?.warnings.map(w=><p key={w} className="note">{w}</p>)}{(error||!!data?.warnings.length)&&<button onClick={()=>setRetry(retry+1)}>Retry supplier search</button>}
 {data&&<><small>Approximate straight-line distances from the ZIP-code center. Business listings from Overture Maps Places. Coverage and contact freshness vary.</small>{!data.rows.length&&<p>No matching locations with published contact information were found in the available sources.</p>}<div className="supplier-grid">{data.rows.map(s=><article key={s.name+s.distance}><strong>{s.name}</strong><div>{s.city}, {s.state} · {s.distance.toFixed(1)} mi</div><small>{s.categories.join(" · ")}{s.match?" · Recommended category match":""}</small><div className="supplier-links">{s.phone&&<a href={"tel:"+s.phone.replace(/[^\d+]/g,"")}>{s.phone}</a>}{s.website&&<a href={s.website} target="_blank" rel="noreferrer">Business website ↗</a>}{s.source!==s.website&&<a href={s.source} target="_blank" rel="noreferrer">Listing source ↗</a>}</div></article>)}</div></>}
 <p className="fine"><a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Overture Maps data attribution</a></p><p className="fine">These are potential regional suppliers identified based on your project location and material requirements. Contact suppliers directly to confirm material availability, pricing, specifications, and delivery options.</p></section>
}

