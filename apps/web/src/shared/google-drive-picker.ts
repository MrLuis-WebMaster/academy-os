// The Google SDKs are loaded only after an explicit user action. No OAuth token
// is persisted or passed to AcademyOS. The existing upload API validates bytes.
export type DrivePickerConfig={clientId:string;developerKey:string;appId:string};
export const DRIVE_MIMES=['application/pdf','image/png','image/jpeg'] as const;
export const DRIVE_MAX_BYTES=5*1024*1024;
const SCOPE='https://www.googleapis.com/auth/drive.file';
type TokenResult={access_token?:string;error?:string;scope?:string};
type TokenClient={requestAccessToken(options:{prompt:string}):void};
type PickerResult={action?:string;docs?:Array<{id?:string;resourceKey?:string}>};
type Picker={setVisible(visible:boolean):void};
type View={setMimeTypes(mimes:string):View};
type Builder={addView(view:View):Builder;setOAuthToken(token:string):Builder;setDeveloperKey(key:string):Builder;setAppId(id:string):Builder;setOrigin(origin:string):Builder;setSelectableMimeTypes(mimes:string):Builder;setCallback(cb:(data:PickerResult)=>void):Builder;build():Picker};
type SDK={gapi?:{load(name:string,options:{callback:()=>void;onerror:()=>void;timeout:number;ontimeout:()=>void}):void};google?:{accounts?:{oauth2?:{initTokenClient(config:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(result:TokenResult)=>void;error_callback:()=>void}):TokenClient}};picker?:{View:new (id:string)=>View;ViewId:{DOCS:string};PickerBuilder:new ()=>Builder;Action:{PICKED:string;CANCEL:string}}}};
const sdk=()=>window as unknown as SDK;
const scripts=new Map<string,Promise<void>>();
function loadScript(url:string){
 const existing=scripts.get(url);if(existing)return existing;
 const pending=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src=url;script.async=true;script.referrerPolicy='strict-origin-when-cross-origin';
  const timeout=setTimeout(()=>fail(),15000);
  function fail(){clearTimeout(timeout);script.remove();reject(new Error('No se pudo cargar el selector de Google.'));}
  script.onload=()=>{clearTimeout(timeout);resolve();};script.onerror=fail;document.head.append(script);
 });
 scripts.set(url,pending);void pending.catch(()=>scripts.delete(url));return pending;
}
let prepared:Promise<void>|undefined;
export function prepareDrivePicker(){
 if(prepared)return prepared;
 prepared=Promise.all([loadScript('https://accounts.google.com/gsi/client'),loadScript('https://apis.google.com/js/api.js')]).then(()=>new Promise<void>((resolve,reject)=>{
  const api=sdk().gapi;if(!api){reject(new Error('Google no está disponible.'));return;}
  const fail=()=>reject(new Error('No se pudo inicializar Google Picker.'));
  api.load('picker',{callback:resolve,onerror:fail,timeout:15000,ontimeout:fail});
 })).then(()=>{if(!sdk().google?.accounts?.oauth2||!sdk().google?.picker)throw new Error('Google Picker no está disponible.');});
 void prepared.catch(()=>{prepared=undefined;});return prepared;
}
export function pickDriveFile(config:DrivePickerConfig,signal:AbortSignal):Promise<File|null>{
 return new Promise((resolve,reject)=>{
  const google=sdk().google,oauth=google?.accounts?.oauth2,pickerApi=google?.picker;
  if(!oauth||!pickerApi||signal.aborted){reject(new Error('Selector no disponible.'));return;}
  let settled=false,selected=false,picker:Picker|undefined;
  const timer=setTimeout(()=>finish(null,new Error('La selección de Google expiró.')),180000);
  const abort=()=>finish(null);
  function finish(file:File|null,error?:unknown){
   if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);
   try{picker?.setVisible(false);}catch{}
   if(error)reject(error);else resolve(file);
  }
  signal.addEventListener('abort',abort,{once:true});
  try{
   const client=oauth.initTokenClient({client_id:config.clientId,scope:SCOPE,include_granted_scopes:false,error_callback:()=>finish(null,new Error('No se pudo abrir la autorización de Google.')),callback:result=>{
    if(settled)return;
    const token=result.access_token;
    if(result.error||!token||!result.scope?.split(/\s+/).includes(SCOPE)){finish(null,new Error('Google no concedió acceso al archivo.'));return;}
    try{
     const mimes=DRIVE_MIMES.join(',');
     const view=new pickerApi.View(pickerApi.ViewId.DOCS).setMimeTypes(mimes);
     picker=new pickerApi.PickerBuilder().addView(view).setSelectableMimeTypes(mimes).setOAuthToken(token).setDeveloperKey(config.developerKey).setAppId(config.appId).setOrigin(window.location.origin).setCallback(data=>{
      if(settled||selected)return;
      if(data.action===pickerApi.Action.CANCEL){finish(null);return;}
      if(data.action!==pickerApi.Action.PICKED)return;
      selected=true;picker?.setVisible(false);
      const doc=data.docs?.[0];
      if(!doc?.id){finish(null,new Error('Archivo no disponible.'));return;}
      void downloadDriveFile(token,doc.id,doc.resourceKey,signal).then(file=>finish(file),error=>finish(null,error));
     }).build();
     picker.setVisible(true);
    }catch(error){finish(null,error);}
   }});
   // Must run from a click after the SDK preparation step.
   client.requestAccessToken({prompt:'select_account'});
  }catch(error){finish(null,error);}
 });
}
export async function downloadDriveFile(token:string,id:string,resourceKey:string|undefined,signal:AbortSignal,transport:typeof fetch=fetch){
 if(!/^[A-Za-z0-9_-]{1,256}$/.test(id)||!token||token.length>4096)throw new Error('Archivo no válido.');
 const headers:Record<string,string>={Authorization:'Bearer '+token};
 if(resourceKey){if(!/^[A-Za-z0-9_-]{1,256}$/.test(resourceKey))throw new Error('Clave de archivo no válida.');headers['X-Goog-Drive-Resource-Keys']=id+'/'+resourceKey;}
 const base='https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id);
 const options={headers,signal:AbortSignal.any([signal,AbortSignal.timeout(20000)]),credentials:'omit' as const,redirect:'error' as const,cache:'no-store' as const};
 const meta=await transport(base+'?supportsAllDrives=true&fields=id,name,mimeType,size,trashed,capabilities(canDownload)',options);
 if(!meta.ok)throw new Error('Google no permitió consultar el archivo.');
 const data=await meta.json() as {id?:string;name?:string;mimeType?:string;size?:string;trashed?:boolean;capabilities?:{canDownload?:boolean}};
 const size=typeof data.size==='string'&&/^\d+$/.test(data.size)?Number(data.size):0;
 if(data.id!==id||data.trashed||data.capabilities?.canDownload!==true||!DRIVE_MIMES.some(m=>m===data.mimeType)||!Number.isSafeInteger(size)||size<1||size>DRIVE_MAX_BYTES)throw new Error('Selecciona un PDF, PNG o JPEG descargable de hasta 5 MiB.');
 const response=await transport(base+'?alt=media&supportsAllDrives=true',options);
 if(!response.ok||!response.body)throw new Error('No se pudo descargar el archivo desde Drive.');
 const reader=response.body.getReader();const chunks:Uint8Array<ArrayBuffer>[]=[];let total=0;
 try{
  while(true){
   const next=await reader.read();if(next.done)break;
   total+=next.value.byteLength;
   if(total>DRIVE_MAX_BYTES||total>size)throw new Error('El archivo cambió o excede el límite.');
   chunks.push(new Uint8Array(next.value));
  }
 }catch(error){await reader.cancel().catch(()=>{});throw error;}
 finally{reader.releaseLock();}
 if(total!==size)throw new Error('El archivo cambió durante la descarga.');
 const name=(data.name||'material').replace(/[\\/\u0000-\u001f]/g,'_').slice(0,140);
 return new File(chunks,name,{type:data.mimeType!});
}
