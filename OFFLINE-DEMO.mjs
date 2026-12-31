import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
const root = fileURLToPath(new URL('./dist/', import.meta.url));
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp'};
try {
  await readFile(path.join(root, 'index.html'));
} catch {
  console.error('Demo build missing. Run npm ci and npm run build before starting the demo.');
  process.exit(1);
}
const server = createServer(async (req,res) => {
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);return res.end();}
  try {
    const pathname = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
    if(pathname==='/api/health'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({gemini:false,supabase:false,model:null}));}
    const name=path.resolve(root, '.'+(pathname==='/'?'/index.html':pathname));
    if(!name.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);return res.end();}
    const content=await readFile(name);
    res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:content);
  }catch{res.writeHead(404);res.end('Not found');}
});
server.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/?demo=1';
  console.log('CivicLens offline demo: '+url);
  console.log('Serving the local demo build. Keep this window open. Press Ctrl+C to stop.');
  if(!process.argv.includes('--no-open')){
    const commands=process.platform==='win32'?['cmd.exe',['/d','/c','start','',url]]:process.platform==='darwin'?['open',[url]]:['xdg-open',[url]];
    const p=spawn(commands[0],commands[1],{stdio:'ignore',detached:true});p.on('error',()=>{});p.unref();
  }
});
