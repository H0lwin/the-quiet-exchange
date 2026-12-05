import { createFileRoute } from "@tanstack/react-router";
import { useEffect,useState } from "react";
import { Panel,RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";
export const Route=createFileRoute("/notifications")({head:()=>pageHead("Notifications","Account notifications."),component:()=> <RequireLogin><NotificationsPage/></RequireLogin>});
type Notification={id:string;title:string;body:string;read_at:string|null;created_at:string};
function NotificationsPage(){const {auth}=useStore();const [rows,setRows]=useState<Notification[]>([]);const load=()=>auth&&api<Notification[]>("/notifications",{},auth.token).then(setRows).catch(()=>setRows([]));useEffect(()=>{load();},[auth]);const mark=async(id:string)=>{if(!auth)return;await api<void>(`/notifications/${id}/read`,{method:"PATCH"},auth.token);load()};return <Panel title={`Notifications (${rows.filter(r=>!r.read_at).length} unread)`} className="max-w-3xl"><div className="space-y-2">{rows.map(r=><div key={r.id} className={`border border-border p-2 ${r.read_at?"":"border-primary"}`}><div className="flex flex-wrap justify-between gap-2"><b className="break-words">{r.title}</b><span className="mono text-[10px] text-muted-foreground">{r.created_at}</span></div><p className="text-[12px]">{r.body}</p>{!r.read_at&&<button className="btn btn-sm mt-1" onClick={()=>mark(r.id)}>Mark read</button>}</div>)}{rows.length===0&&<p className="text-muted-foreground">No notifications.</p>}</div></Panel>}
