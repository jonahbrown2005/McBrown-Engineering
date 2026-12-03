import assert from "node:assert/strict";
const base="http://127.0.0.1:"+(process.env.PORT||8765);
for(const zip of ["29631","30303","10001","60601","77001"]){
 for(const mode of ["metals","concrete"]){
  const response=await fetch(base+"/api/suppliers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({zip,mode,material:mode==="metals"?"a36":"c4000"})});
  const data=await response.json();
  assert.equal(response.status,200,JSON.stringify(data));assert.ok([50,75].includes(data.radius));
  assert.ok(data.rows.length>=5&&data.rows.length<=10);
  assert.ok(new Set(data.rows.map(r=>r.name.toLowerCase())).size>=3);
  for(const [index,row] of data.rows.entries()){
   assert.ok(row.city&&row.state&&(row.website||row.phone));
   assert.ok(row.distance>=0&&row.distance<=data.radius);
   assert.ok(!index||data.rows[index-1].distance<=row.distance);
   assert.match(row.source,/explore\.overturemaps\.org\/\?mode=inspect&feature=places\.place\./);
  }
  console.log(zip,mode,data.rows.length,"of",data.found,"within",data.radius,"mi;",data.rows.slice(0,2).map(r=>r.name).join(" / "),data.warnings.join(" "));
 }
}
