export function drivePickerConfig(uploadsEnabled:boolean,env:Record<string,string|undefined>){
 if(!uploadsEnabled||env.ACADEMY_DRIVE_PICKER_ENABLED!=='true')return null;
 const clientId=env.GOOGLE_DRIVE_PICKER_CLIENT_ID||'',developerKey=env.GOOGLE_DRIVE_PICKER_API_KEY||'',appId=env.GOOGLE_DRIVE_PICKER_APP_ID||'';
 if(!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)||!/^AIza[A-Za-z0-9_-]{20,100}$/.test(developerKey)||!/^\d{5,30}$/.test(appId))return null;
 return {clientId,developerKey,appId};
}
