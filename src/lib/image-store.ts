type StoredImage = { id:string; blob:Blob; name:string; type:string; createdAt:number };

let dbPromise: Promise<IDBDatabase>|null=null;

function openDb():Promise<IDBDatabase>{
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{const request=indexedDB.open("quiet-exchange-images",1);request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains("images"))db.createObjectStore("images",{keyPath:"id"})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});
 return dbPromise;
}

export async function saveImage(file:File):Promise<string>{
 if(!file.type.startsWith("image/"))throw new Error("Only image files are allowed.");
 if(file.size>2*1024*1024)throw new Error(`${file.name} exceeds the 2 MB limit.`);
 const db=await openDb();const id=crypto.randomUUID();const record:StoredImage={id,blob:file,name:file.name,type:file.type,createdAt:Date.now()};
 await new Promise<void>((resolve,reject)=>{const tx=db.transaction("images","readwrite");tx.objectStore("images").put(record);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});
 return id;
}

export async function getImageUrl(id:string):Promise<string|undefined>{
 const db=await openDb();const record=await new Promise<StoredImage|undefined>((resolve,reject)=>{const tx=db.transaction("images","readonly");const req=tx.objectStore("images").get(id);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});
 return record?URL.createObjectURL(record.blob):undefined;
}

export const getImage=getImageUrl;

export async function deleteImage(id:string):Promise<void>{const db=await openDb();await new Promise<void>((resolve,reject)=>{const tx=db.transaction("images","readwrite");tx.objectStore("images").delete(id);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)});}
