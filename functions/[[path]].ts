// r2-wasm-proxy/functions/[[path]].ts

interface Env {
  R2_WASM_BUCKET: R2Bucket;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  const r2Key = params.path.join('/');

  if (!env.R2_WASM_BUCKET) {
    return new Response('R2 binding not configured', { status: 500 });
  }

  // --- 处理预检请求 (OPTIONS) ---
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Request-Id',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  // --- 处理 GET/HEAD 请求 ---
  // R2 的 .get() 方法可以自动处理 HEAD 请求
  const object = await env.R2_WASM_BUCKET.get(r2Key);

  if (object === null) {
    return new Response(`WASM artifact not found: ${r2Key}`, { status: 404 });
  }
  
  const headers = new Headers();
  
  // 1. 自动写入文件元数据
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  
  // 2. 强制添加 CORS 头 (允许任何源访问)
  headers.set('Access-Control-Allow-Origin', '*'); // 允许所有域名
  headers.set('Access-Control-Allow-Methods', 'GET, HEAD');
  
  // 3. 强制设置 Content-Type (可选，但推荐)
  if (r2Key.endsWith('.wasm')) {
      headers.set('Content-Type', 'application/wasm');
  }

  return new Response(object.body, {
    headers,
  });
};