import { createFileRoute } from "@tanstack/react-router";
import { RequireLogin } from "@/components/market/bits";
import { ProductEditor } from "./products.editor";
export const Route=createFileRoute("/admin/products/new")({component:()=> <RequireLogin admin><ProductEditor /></RequireLogin>});
