import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Panel, RequireLogin } from "@/components/market/bits";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/admin/products")({head:()=>pageHead("Product management","Create and edit marketplace products."),component:()=> <RequireLogin admin><ProductsLayout/></RequireLogin>});

type Listing={id:string;title:string;description:string;category_id:number;category:string;vendor:string;price_usd:number;stock:number;status:string;ships_from:string;ships_to:string;escrow:number;finalize_early:number;refund_policy:string;digital_delivery:string};
type Category={id:number;name:string;enabled:number};

function ProductsPage(){
 const {auth}=useStore(); const navigate=useNavigate(); const [rows,setRows]=useState<Listing[]>([]); const [categories,setCategories]=useState<Category[]>([]); const [message,setMessage]=useState("");
 const load=()=>{if(auth){api<Listing[]>("/admin/listings",{},auth.token).then(setRows).catch((e)=>setMessage(e instanceof Error?e.message:"Could not load products"));api<Category[]>("/admin/categories",{},auth.token).then(setCategories).catch(()=>undefined)}};
 useEffect(load,[auth]);
 const remove=async(id:string)=>{if(!auth||!window.confirm("Delete this product?"))return;try{await api<void>(`/admin/listings/${id}`,{method:"DELETE"},auth.token);setMessage("Product deleted.");load()}catch(e){setMessage(e instanceof Error?e.message:"Delete failed")}};
 return <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h1>Products</h1><Link to="/admin/products/new" className="btn btn-primary">Create product</Link></div>{message&&<div className="border border-border p-2 text-[12px]">{message}</div>}<Panel title="All products"><div className="tbl-scroll"><table className="tbl"><thead><tr><th>Product</th><th>Category</th><th>Vendor</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.map((r)=><tr key={r.id}><td className="min-w-[180px] break-words"><b>{r.title}</b><div className="mono text-[10px] text-muted-foreground">{r.id}</div></td><td>{r.category}</td><td>{r.vendor}</td><td className="mono whitespace-nowrap">${r.price_usd.toFixed(2)}</td><td>{r.stock}</td><td><span className="tag">{r.status}</span></td><td className="whitespace-nowrap"><Link to="/admin/products/$id/edit" params={{id:r.id}} className="btn btn-sm">Edit</Link><button className="btn btn-sm btn-danger ml-1" onClick={()=>remove(r.id)}>Delete</button></td></tr>)}</tbody></table></div>{rows.length===0&&<p className="mt-2 text-[12px] text-muted-foreground">No products yet.</p>}</Panel></div>
}

function ProductsLayout(){
 const pathname=useRouterState({select:(state)=>state.location.pathname});
 return pathname === "/admin/products" ? <ProductsPage/> : <Outlet/>;
}
