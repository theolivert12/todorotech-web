const fs=require("fs"),O="/home/claude/ocrwork/",R=require("/home/claude/foto_wip/leser.js");const b=fs.readFileSync(process.argv[2]);R.load(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const J=JSON.parse(fs.readFileSync(O+"eval.json"));
for(const k of (process.argv[4]||"live,voll").split(",")){const raw=fs.readFileSync(O+k+".raw");let p=0;const T={};let ms=0,c=0;const bad=[];
 for(const e of J[k]){const I=raw.subarray(p,p+e.w*e.h);p+=e.w*e.h;if(process.argv[3]!=="alle"&&!e.hold)continue;const t=Date.now(),r=R.read(I,e.w,e.h,k==="live");ms+=Date.now()-t;c++;const g=e.hold?"Test":"Training",z=T[g]||=({n:0,alles:0,leer:0,teil:0,falsch:0});z.n++;
  const f=r.v.map((v,i)=>v==null?0:e.val[i]==="x"?0:String(v)===e.val[i]?1:-1),need=e.val.filter(x=>x!=="x").length;if(f.includes(-1)){z.falsch++;bad.push(`${g[1]==="e"?"T":"L"}${e.id} ${e.val.join("/")} gelesen ${r.v.join("/")} ${r.p.map(x=>x.toFixed(2))}`);}else if(f.filter(x=>x===1).length===need)z.alles++;else if(f.every(x=>x===0))z.leer++;else z.teil++;}
 console.log(k,JSON.stringify(T),Math.round(ms/c)+" ms");console.log(bad.slice(0,25).join("\n"));}
