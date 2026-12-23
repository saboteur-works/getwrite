import {spawn} from 'node:child_process'; import {mkdtemp,readdir,readFile,rm,stat} from 'node:fs/promises'; import {randomFillSync,createHash,randomBytes} from 'node:crypto'; import path from 'node:path'; import {tmpdir} from 'node:os'; import {execSync} from 'node:child_process';
const REPO=process.cwd(); const PORT=7391; const B=`http://127.0.0.1:${PORT}`;
const work=await mkdtemp(path.join(tmpdir(),'gw-att-')); const proj=path.join(work,'projects'); const {mkdir}=await import('node:fs/promises'); await mkdir(proj);
const secret=randomBytes(32).toString('hex');
const srv=spawn('node',['-r',new URL("./mem.cjs", import.meta.url).pathname,`${REPO}/frontend/.next/standalone/frontend/server.js`],{cwd:`${REPO}/frontend/.next/standalone/frontend`,env:{PATH:process.env.PATH,HOME:work,MEM_FILE:path.join(work,'mem.json'),PORT:String(PORT),HOSTNAME:'127.0.0.1',NODE_ENV:'production',GETWRITE_DESKTOP:'1',GETWRITE_PROJECTS_DIR:proj,GETWRITE_TEMPLATES_DIR:`${REPO}/getwrite-config/templates/project-types`,GETWRITE_SHARING_DIR:work,GETWRITE_SAVED_PROJECT_TYPES_DIR:path.join(work,'types'),GETWRITE_WINDOW_SECRET:secret},stdio:['ignore','pipe','pipe']});
let log='';srv.stdout.on('data',d=>log+=d);srv.stderr.on('data',d=>log+=d);
const {readFileSync}=await import('node:fs');const rss=()=>{try{const [n,p]=JSON.parse(readFileSync(path.join(work,'mem.json')));return n+' MiB (peak '+p+')'}catch{return 'n/a'}};
const sha=b=>createHash('sha256').update(b).digest('hex');
const J=async(m,u,b)=>{const r=await fetch(B+u,{method:m,headers:{'content-type':'application/json','x-getwrite-window':secret},body:b?JSON.stringify(b):undefined});const t=await r.text();let j;try{j=JSON.parse(t)}catch{j=t.slice(0,300)}return {s:r.status,j}};
const walk=async d=>(await readdir(d,{recursive:true,withFileTypes:true})).filter(e=>e.isFile()).map(e=>path.join(e.parentPath,e.name));
const big=async()=>{const o=[];for(const f of await walk(proj)){let s;try{s=(await stat(f)).size}catch{continue};if(s>5e6)o.push([path.relative(proj,f).replace(/^[^/]+\//,''),s])}return o};
const step=(n,v)=>console.log(n.padEnd(34),typeof v==='string'?v:JSON.stringify(v),'| server RSS',rss());
try{
 for(let i=0;i<60;i++){try{await fetch(B+'/api/encryption');break}catch{await new Promise(r=>setTimeout(r,250))}}
 const types=await J('GET','/api/project-types'); 
 const p=await J('POST','/api/projects',{name:'Size test',projectType:process.argv[2]}); step('create project',p.s+' '+(p.s!==200?JSON.stringify(p.j):''));
 const pid=(await readdir(proj)).find(x=>/^[0-9a-f-]{36}$/.test(x));
 const e=process.argv[4]==='plain'?{s:'skipped (control)',j:{}}:await J('POST','/api/encryption',{action:'enable',projectId:pid,projectName:'Size test',passphrase:'throwaway test phrase 1'}); step('enable encryption',{s:e.s,enc:e.j.encryptedProjectIds?.includes(pid),err:e.j.error});
 const c=await J('POST','/api/resource',{projectId:pid,resourceData:{name:'Big source',type:'source'}}); const rid=c.j.resource?.id??c.j.resource?.resource?.id; step('create source',{s:c.s,rid:!!rid,err:rid?undefined:c.j});
 const N=+process.argv[3]; const buf=Buffer.alloc(N); randomFillSync(buf);
 buf.write('RIFF',0);buf.writeUInt32LE(N-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(2,22);buf.writeUInt32LE(44100,24);buf.writeUInt32LE(176400,28);buf.writeUInt16LE(4,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(N-44,40);
 const h=sha(buf);
 const f=new FormData();f.set('projectId',pid);f.set('resourceId',rid);f.set('file',new File([buf],'big.wav',{type:'audio/wav'}));
 let t=Date.now(); const a=await fetch(B+'/api/project/source-attachments',{method:'POST',headers:{'x-getwrite-window':secret},body:f}); const at=await a.text(); step(`add ${N} bytes`,`${a.status} ${Date.now()-t}ms ${a.status!==200?at.slice(0,300):''}`);
 if(a.status!==200) throw new Error('add refused');
 const aid=JSON.parse(at).id; const files=await big(); step('stored',files);
 const disk=await readFile(path.join(proj,pid,files[0][0])); step('at rest is ciphertext',String(!disk.includes(buf.subarray(1000,1064))&&!disk.subarray(0,4).equals(Buffer.from('RIFF'))));
 const read=async n=>{t=Date.now();const r=await fetch(`${B}/api/project/source-attachments/bytes?projectId=${pid}&resourceId=${rid}&attachmentId=${aid}`,{headers:{'x-getwrite-window':secret}});const b=Buffer.from(await r.arrayBuffer());step(n,`${r.status} ${b.length} bytes ${Date.now()-t}ms identical=${sha(b)===h}`)};
 await read('read back');
 if(process.argv[4]==='browser'){const {createRequire}=await import('node:module');const rq=createRequire(REPO+'/frontend/package.json');let pw;try{pw=rq('playwright')}catch{pw=rq('@playwright/test')}
  const br=await pw.chromium.launch();const pg=await br.newPage({extraHTTPHeaders:{'x-getwrite-window':secret}});await pg.goto(B+'/preferences');
  const out=await pg.evaluate(async u=>{const r=await fetch(u);const b=await r.blob();const a=new Audio(URL.createObjectURL(b));a.muted=true;const w=e=>new Promise((ok,no)=>{a.addEventListener(e,ok,{once:true});a.onerror=()=>no(new Error('media error '+a.error?.code))});const m=w('loadedmetadata');a.load();await m;const d=a.duration;const sk=w('seeked');a.currentTime=d-2;await sk;await a.play();await new Promise(r=>setTimeout(r,500));return {status:r.status,size:b.size,duration:d,time:a.currentTime}},`/api/project/source-attachments/bytes?projectId=${pid}&resourceId=${rid}&attachmentId=${aid}`);
  step('chromium playback',out);await br.close()}
 const trash=async()=>(await J('GET',`/api/project/${pid}/trash`));
 for (const kind of ['attachment','source']){
  const del=async()=>kind==='attachment'?J('DELETE','/api/project/source-attachments',{projectId:pid,resourceId:rid,attachmentId:aid}):J('POST',`/api/resource/${rid}/delete`,{projectId:pid,projectPath:path.join(proj,pid)});
  if(kind==='source'){const f2=new FormData();f2.set('projectId',pid);f2.set('resourceId',rid)}
  t=Date.now();let d=await del();step(`trash ${kind}`,`${d.s} ${Date.now()-t}ms ${d.s>=300?JSON.stringify(d.j):''}`);step('  files >5MB',await big());
  const id=kind==='attachment'?aid:rid; t=Date.now();const r=await J('POST',`/api/project/${pid}/trash/restore`,{ids:[id]});step(`restore ${kind}`,`${r.s} ${Date.now()-t}ms ${JSON.stringify(r.j).slice(0,250)}`);await read('  read after restore');
 }
 await J('POST',`/api/resource/${rid}/delete`,{projectId:pid,projectPath:path.join(proj,pid)});
 t=Date.now();const q=await J('POST',`/api/project/${pid}/trash/purge`,{ids:[rid]});step('purge source',`${q.s} ${Date.now()-t}ms ${JSON.stringify(q.j).slice(0,250)}`);step('  files >5MB',await big());
 step('  files naming source/attachment',String((await walk(proj)).filter(x=>x.includes(rid)||x.includes(aid)).length)); const l=await trash();step('  trash list',{s:l.s,j:l.j});
}catch(e){console.log('STOPPED',e.message)}finally{const gone=new Promise(r=>srv.on('exit',r));srv.kill();await gone;console.log('--- server log tail\n'+log.slice(-1200));await rm(work,{recursive:true,force:true})}
