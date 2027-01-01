import { delivered, framePath, publishedScene } from '../../../../server/scenes/registry';
import { scope } from '../../../../server/scenes/schema';

export async function GET(request:Request) {
  const params = new URL(request.url).searchParams;
  const input = scope.safeParse(params.get('venue') ?? '');
  if (!input.success) return Response.json({error:'无效的场地编号'},{status:400});
  const scene = await publishedScene((params.get('category') ?? 'venue') === 'venue' ? input.data : '').catch(()=>null);
  if (scene === null) return Response.json({error:'暂时无法获取场景清单'},{status:503,headers:{'Cache-Control':'no-store'}});
  if (!scene) return Response.json({error:'暂无已发布场景'},{status:404});
  return Response.json({...scene, src:framePath(scene.id), config:delivered(scene.config)},
    {headers:{'Cache-Control':'no-store'}});
}
