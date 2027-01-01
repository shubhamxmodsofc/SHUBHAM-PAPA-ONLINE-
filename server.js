'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const APP_SECRET = process.env.APP_SECRET || '';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'database.json');
const TELEGRAM_URL = 'https://t.me/+GJ6aSOcFKOY0MjA1';
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.startsWith('CHANGE_')) console.warn('WARNING: Set a strong ADMIN_PASSWORD in Railway Variables.');
if (!APP_SECRET || APP_SECRET.startsWith('CHANGE_')) console.warn('WARNING: Set APP_SECRET in Railway Variables.');

const defaults = () => ({
  keys: {},
  config: {
    switches: {},
    global: { destPath: '' },
    control: { location_FFMAX: true, location_FFI: true, aim_FFMAX: true, aim_FFI: true },
    overlay: { enabled: true, text: 'RS PAPA', color: '#A78BFA', bold: true },
    brand: { name: 'RS MODDER FF', hasLogo: false, updatedAt: '1' },
    update: { enabled: false, versionCode: 0, versionName: '1.0', title: 'UPDATE AVAILABLE', message: 'A new version is available.', buttonText: 'UPDATE NOW', url: '', force: false },
    ui: {}
  }
});
function load(){ try { const d=JSON.parse(fs.readFileSync(DATA_FILE,'utf8')); return {keys:d.keys||{},config:{...defaults().config,...(d.config||{})}}; } catch { return defaults(); } }
let db=load();
function save(){ fs.mkdirSync(path.dirname(DATA_FILE),{recursive:true}); const tmp=DATA_FILE+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(db,null,2)); fs.renameSync(tmp,DATA_FILE); }
function send(res,status,obj,headers={}){ const body=JSON.stringify(obj); res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',...headers}); res.end(body); }
function readBody(req){ return new Promise((resolve,reject)=>{let s=''; req.on('data',c=>{s+=c;if(s.length>1e6){reject(new Error('Body too large'));req.destroy();}});req.on('end',()=>{try{resolve(s?JSON.parse(s):{});}catch{reject(new Error('Invalid JSON'));}});req.on('error',reject);}); }
function admin(req){ const h=req.headers.authorization||''; const token=h.startsWith('Bearer ')?h.slice(7):''; if(!APP_SECRET || !ADMIN_PASSWORD) return false; const expected=crypto.createHmac('sha256',APP_SECRET).update(ADMIN_PASSWORD).digest('hex'); const got=crypto.createHmac('sha256',APP_SECRET).update(token).digest('hex'); return crypto.timingSafeEqual(Buffer.from(expected),Buffer.from(got)); }
function route(req,res){ const u=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&u.pathname==='/health') return send(res,200,{ok:true});
 if(req.method==='GET'&&u.pathname==='/') { const f=path.join(__dirname,'public','index.html');res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return fs.createReadStream(f).pipe(res); }
 if(req.method==='GET'&&u.pathname==='/api/public/config'){ const body=JSON.stringify({FIXA_CONFIG:db.config}); const etag='"'+crypto.createHash('sha1').update(body).digest('hex')+'"'; if(req.headers['if-none-match']===etag){res.writeHead(304,{'ETag':etag,'Cache-Control':'no-store'});return res.end();}res.writeHead(200,{'Content-Type':'application/json','ETag':etag,'Cache-Control':'no-store'});return res.end(body); }
 if(req.method==='GET'&&u.pathname==='/api/public/brand-logo') return send(res,200,{logo:''});
 if(req.method==='POST'&&u.pathname==='/api/public/verify-key') return readBody(req).then(({key,device_id})=>{const k=String(key||'').trim().toUpperCase();const rec=db.keys[k];const now=Date.now();let valid=!!rec&&rec.active!==false&&(!rec.expiresAt||Number(rec.expiresAt)>now);let status=valid?'OK':(!rec?'INVALID':(rec.active===false?'DISABLED':'EXPIRED'));if(valid&&!rec.unlimited){const ids=String(rec.deviceId||'').split(/[\s,]+/).filter(Boolean);const dev=String(device_id||'');if(!dev||(!ids.includes(dev)&&ids.length)){valid=false;status='DEVICE';}else if(!ids.length){rec.deviceId=dev;save();}}
 return send(res,200,{valid,status,message:valid?'License verified successfully.':'Key is invalid, disabled, expired, or locked to another device.',tier:rec?.tier==='paid'?'paid':'free',expiresAt:Number(rec?.expiresAt||0),unlimited:rec?.unlimited!==false,note:rec?.note||'',deviceId:String(device_id||''),serverTime:now,retryAfter:0});}).catch(e=>send(res,400,{error:e.message}));
 if(req.url.startsWith('/api/admin/') && u.pathname!=='/api/admin/login') { if(!admin(req)) return send(res,401,{error:'Unauthorized'}); }
 if(req.method==='POST'&&u.pathname==='/api/admin/login') return readBody(req).then(({password})=>{if(!ADMIN_PASSWORD||String(password||'')!==ADMIN_PASSWORD)return send(res,401,{error:'Wrong password'});return send(res,200,{token:ADMIN_PASSWORD,telegramUrl:TELEGRAM_URL});}).catch(e=>send(res,400,{error:e.message}));
 if(req.method==='GET'&&u.pathname==='/api/admin/data') return send(res,200,{keys:db.keys,config:db.config,telegramUrl:TELEGRAM_URL});
 if(req.method==='PUT'&&u.pathname==='/api/admin/config') return readBody(req).then(({config})=>{if(!config||typeof config!=='object')return send(res,400,{error:'config required'});db.config={...defaults().config,...config};save();return send(res,200,{ok:true});}).catch(e=>send(res,400,{error:e.message}));
 if(req.method==='POST'&&u.pathname==='/api/admin/keys') return readBody(req).then(({key,tier='free',days=0,unlimited=true,note=''})=>{const k=String(key||'').trim().toUpperCase();if(!/^[A-Z0-9_-]{5,64}$/.test(k))return send(res,400,{error:'Key must be 5-64 characters (A-Z, 0-9, _ or -).'});const d=Number(days)||0;db.keys[k]={active:true,tier:tier==='paid'?'paid':'free',expiresAt:d>0?Date.now()+d*86400000:0,unlimited:!!unlimited,deviceId:'',note:String(note).slice(0,160),createdAt:Date.now()};save();return send(res,200,{ok:true,key:k,record:db.keys[k]});}).catch(e=>send(res,400,{error:e.message}));
 if(req.method==='PATCH'&&u.pathname.startsWith('/api/admin/keys/')) return readBody(req).then(p=>{const k=decodeURIComponent(u.pathname.split('/').pop()).toUpperCase();if(!db.keys[k])return send(res,404,{error:'Key not found'});db.keys[k]={...db.keys[k],...p};save();return send(res,200,{ok:true});}).catch(e=>send(res,400,{error:e.message}));
 if(req.method==='DELETE'&&u.pathname.startsWith('/api/admin/keys/')){const k=decodeURIComponent(u.pathname.split('/').pop()).toUpperCase();delete db.keys[k];save();return send(res,200,{ok:true});}
 return send(res,404,{error:'Not found'});
}
http.createServer((req,res)=>{Promise.resolve(route(req,res)).catch(e=>{console.error(e);if(!res.headersSent)send(res,500,{error:'Internal server error'});});}).listen(PORT,'0.0.0.0',()=>console.log('RS Online Control listening on '+PORT));
