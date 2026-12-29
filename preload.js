const {contextBridge,ipcRenderer}=require('electron');
const call=(channel,...args)=>ipcRenderer.invoke(channel,...args);
contextBridge.exposeInMainWorld('so',{
 hide:()=>call('tab:hide'),newTab:u=>call('tab:new',u),switchTab:id=>call('tab:switch',id),closeTab:id=>call('tab:close',id),nav:(a,s)=>call('tab:nav',a,s),onTabs:fn=>ipcRenderer.on('tabs',(_,v)=>fn(v)),
 places:()=>call('files:places'),list:p=>call('files:list',p),open:p=>call('files:open',p),pick:()=>call('files:pick'),destination:()=>call('files:destination'),copy:(f,d)=>call('files:copy',f,d),recommended:()=>call('files:recommended'),preview:p=>call('files:preview',p),
 wall:()=>call('wall:pick'),startup:()=>call('startup:get'),setStartup:v=>call('startup:set',v),updates:()=>call('update:check'),install:()=>call('update:install'),onUpdate:fn=>ipcRenderer.on('update:ready',()=>fn()),onUpdateStatus:fn=>ipcRenderer.on('update:status',(_,s)=>fn(s)),version:()=>call('app:version'),quit:()=>call('app:quit')
});
