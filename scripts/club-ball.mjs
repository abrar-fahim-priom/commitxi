// Generate the tumbling Commit XI ball. Truncating an icosahedron gives
// twelve pentagons at the vertices and twenty hexagons at the face centres.
import sharp from 'sharp'
import fs from 'node:fs'
const {frames,cols,size}=JSON.parse(fs.readFileSync('data/award-sprites.json','utf8')).ball
const phi=(1+Math.sqrt(5))/2
const vertices=[]
for(const a of [-1,1]) for(const b of [-phi,phi]) vertices.push([0,a,b],[a,b,0],[b,0,a])
const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0)
const faces=[]
for(const [i,a] of vertices.entries()) for(const [j,b] of vertices.entries()) for(const [k,c] of vertices.entries()){
 if(i<j&&j<k&&[dot(a,b),dot(b,c),dot(c,a)].every(v=>v>1))
 faces.push(a.map((v,n)=>(v+b[n]+c[n])/(3*(phi+2/3))))
}
// Plane normals divided by the plane's distance from the origin.
const planes=vertices.map(a=>a.map(v=>v/(phi+4/3))).concat(faces)
const width=size*cols,height=size*Math.ceil(frames/cols)
const pixels=Buffer.alloc(width*height*4)
for(let f=0;f<frames;f++){
 const angle=f*2*Math.PI/frames
 const normals=planes.map(([x,y,z])=>{
  const u=x*Math.cos(angle)-z*Math.sin(angle)
  return [u*.8-y*.6,u*.6+y*.8,x*Math.sin(angle)+z*Math.cos(angle)]
 })
 for(let i=0;i<size*size;i++){
  const x=(i%size+.5)/size*2-1,y=(Math.floor(i/size)+.5)/size*2-1
  if(x*x+y*y>=1) continue
  const z=Math.sqrt(1-x*x-y*y)
  let first=-1,second=-1,id=0
  for(let n=0;n<normals.length;n++){
   const p=normals[n],v=p[0]*x+p[1]*y+p[2]*z
   if(v>first){second=first;first=v;id=n}else if(v>second)second=v
  }
  const seam=first-second
  const rgb=id<12?[16,26,45]:[255,248,222]
  const light=.4+.6*Math.max(0,-.45*x-.62*y+.64*z)
  const spec=72*Math.max(0,-.25*x-.34*y+.906*z)**38
  const offset=4*((f%cols)*size+Math.floor(f/cols)*size*width+i%size+Math.floor(i/size)*width)
  for(let c=0;c<3;c++) pixels[offset+c]=Math.min(255, (rgb[c]*light+spec+(1-z)**4*84)*(.32+.68*Math.min(1,seam*220)))
  pixels[offset+3]=Math.min(255,z*z*size*70)
 }
}
await sharp(pixels,{raw:{width,height,channels:4}}).webp({quality:94}).toFile('public/awards/ball.webp')
