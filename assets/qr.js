// QR Model 2, version 5-L, byte mode, mask 0.
function signupQR(url) {
 const bytes = new TextEncoder().encode(url);
 if(bytes.length > 106)return null;
 const bits=[];
 const push=(number,count)=>{for(let i=count-1;i>=0;i--)bits.push(number>>i&1);};
 push(4,4);push(bytes.length,8);bytes.forEach(byte=>push(byte,8));push(0,4);
 while(bits.length%8)bits.push(0);
 const payload=[];
 for(let i=0;i<bits.length;i+=8)payload.push(bits.slice(i,i+8).reduce((number,bit)=>number*2+bit,0));
 for(let i=0;payload.length<108;i++)payload.push(i%2?17:236);
 const multiply=(a,b)=>{
  let result=0;
  while(b){if(b&1)result^=a;b>>=1;a<<=1;if(a&256)a^=285;}
  return result;
 };
 let polynomial=[1], root=1;
 for(let i=0;i<26;i++){
  const next=Array(polynomial.length+1).fill(0);
  polynomial.forEach((coefficient,index)=>{next[index]^=coefficient;next[index+1]^=multiply(coefficient,root);});
  polynomial=next;root=multiply(root,2);
 }
 const remainder=payload.concat(Array(26).fill(0));
 payload.forEach((_,index)=>{
  const factor=remainder[index];
  polynomial.forEach((coefficient,offset)=>remainder[index+offset]^=multiply(coefficient,factor));
 });
 const data=payload.concat(remainder.slice(108));
 const size=37, grid=Array.from({length:size},()=>Array(size).fill(null));
 const put=(x,y,color)=>{if(x>=0&&y>=0&&x<size&&y<size)grid[y][x]=color;};
 [[3,3],[size-4,3],[3,size-4]].forEach(([cx,cy])=>{
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
   const distance=Math.max(Math.abs(x),Math.abs(y));put(cx+x,cy+y,distance!==2&&distance!==4);
  }
 });
 for(let i=8;i<size-8;i++){put(i,6,i%2===0);put(6,i,i%2===0);}
 for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)put(30+x,30+y,Math.max(Math.abs(x),Math.abs(y))!==1);
 const format=0x77c4, formatBit=i=>Boolean(format>>i&1);
 for(let i=0;i<6;i++)put(8,i,formatBit(i));
 put(8,7,formatBit(6));put(8,8,formatBit(7));put(7,8,formatBit(8));
 for(let i=9;i<15;i++)put(14-i,8,formatBit(i));
 for(let i=0;i<8;i++)put(size-1-i,8,formatBit(i));
 for(let i=8;i<15;i++)put(8,size-15+i,formatBit(i));
 put(8,size-8,true);
 let index=0;
 for(let right=size-1;right>=1;right-=2){
  if(right===6)right=5;
  for(let offset=0;offset<size;offset++){
   const y=((right+1)&2)===0?size-1-offset:offset;
   for(let x=right;x>=right-1;x--){
    if(grid[y][x]!==null)continue;
    const bit=(data[index>>3]||0)>>(7-(index&7))&1;
    put(x,y,Boolean(bit^((x+y)%2===0)));index++;
   }
  }
 }
 const scale=7, margin=4, canvas=document.createElement('canvas');
 canvas.width=canvas.height=(size+margin*2)*scale;
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black';
 grid.forEach((row,y)=>row.forEach((pixel,x)=>{if(pixel)ctx.fillRect((x+margin)*scale,(y+margin)*scale,scale,scale);}));
 return canvas.toDataURL('image/png');
}