import {readFile} from "node:fs/promises";
export const alt="Commit XI • Developer trading cards";
export const contentType="image/png";
export default async function Image(){return new Response(new Uint8Array(await readFile(process.cwd()+"/public/editions/Voltage.png")),{headers:{"Content-Type":"image/png"}})}
