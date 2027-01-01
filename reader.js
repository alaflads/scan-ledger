// readBarcodes runs serially on a worker. No frames leave this device.
ZXingWASM.prepareZXingModule({fireImmediately:true,overrides:{wasmBinary:Uint8Array.from(atob('@@WASM@@'),c=>c.charCodeAt(0))}});
self.onmessage=async({data:{frame,live}})=>{
 try{
  const result=await ZXingWASM.readBarcodes(frame,{formats:['DataMatrix'],textMode:'Plain',maxNumberOfSymbols:128,tryHarder:true,tryInvert:!live,tryRotate:true});
  postMessage({hits:result.filter(r=>r.isValid!==false).map(({text,position})=>({text,position}))});
 }catch(e){postMessage({error:String(e)})}
};
