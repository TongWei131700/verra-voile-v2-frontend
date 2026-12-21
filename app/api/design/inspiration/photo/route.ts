import { readPhoto } from '../../../../../server/inspiration/photo-cache';

export async function GET(request:Request){
  if(process.env.NODE_ENV!=='development') return new Response(null,{status:404});
  const bytes=await readPhoto(new URL(request.url).searchParams.get('id')??'');
  if(!bytes) return new Response(null,{status:404});
  return new Response(new Uint8Array(bytes),{headers:{
    'Content-Type':'image/webp','Cache-Control':'private, max-age=31536000, immutable','X-Content-Type-Options':'nosniff'
  }});
}
