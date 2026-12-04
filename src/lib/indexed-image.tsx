import { useEffect,useState } from "react";
import { getImageUrl } from "./image-store";

export function IndexedImage({id,alt,className}:{id:string;alt:string;className?:string}){
 const [url,setUrl]=useState("");
 useEffect(()=>{let live=true;let objectUrl="";getImageUrl(id).then((value)=>{if(live&&value){objectUrl=value;setUrl(value)}}).catch(()=>undefined);return()=>{live=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[id]);
 return url?<img src={url} alt={alt} className={className}/>:<div className={className?`bg-field ${className}`:"bg-field h-16 w-16"}/>;
}
