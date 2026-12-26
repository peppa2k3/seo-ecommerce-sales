export const dynamic = 'force-dynamic';
export async function GET() {
  const headers = {'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
  try {
    const r = await fetch((process.env.API_INTERNAL_URL || 'http://backend:4000')+'/healthz',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000)});
    if (!r.ok || (await r.json()).ok !== true) throw new Error('not ready');
    return Response.json({ok:true},{headers});
  } catch { return Response.json({ok:false},{status:503,headers}); }
}
