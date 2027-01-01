// readBarcodes runs serially on a worker. No frames leave this device.
ZXingWASM.prepareZXingModule({fireImmediately:true,overrides:{wasmBinary:Uint8Array.from(atob('@@WASM@@'),c=>c.charCodeAt(0))}});
self.onmessage=async({data:{frame,live}})=>{
 try{
  const result=await ZXingWASM.readBarcodes(frame,{formats:['DataMatrix'],textMode:'Plain',maxNumberOfSymbols:128,returnErrors:live,tryHarder:true,tryInvert:!live,tryRotate:true});
  postMessage({hits:result.map(({text,position,isValid})=>isValid===false?{unread:true,position}:{text,position})});
 }catch(e){postMessage({error:String(e)})}
};
