import {loadCard} from "@/lib/scout";
import {design} from "@/lib/xi/card";
import {png,render} from "@/lib/xi/render";
export const alt="Commit XI player card";
export const contentType="image/png";
export default async function Image({params}:{params:Promise<{username:string}>}){
 const result=await loadCard((await params).username);
 if("error" in result)return new Response(null,{status:404});
 return png(await render(result.card,design(result.card)));
}
