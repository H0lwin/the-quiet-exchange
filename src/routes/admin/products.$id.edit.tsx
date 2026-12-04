import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { ProductEditor } from "./products.editor";
export const Route=createFileRoute("/admin/products/$id/edit")({component:()=>{const {id}=Route.useParams();return <RequireLogin admin><ProductEditor id={id}/></RequireLogin>}});
