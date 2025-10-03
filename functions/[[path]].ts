import { R2_WASM_BUCKET } from '@/env'

/**
 * Pages Function 的 Context 类型定义
 * @link https://developers.cloudflare.com/pages/platform/functions/api-reference/
 */
interface Env {
  R2_WASM_BUCKET: R2Bucket; // R2 Bucket Binding 是必须的
}

/**
 * 将所有传入请求代理到绑定的 R2 存储桶。
 * R2 Bucket Binding 使得 Worker 可以像操作文件系统一样操作 R2。
 * 
 * @param context - Pages Function 运行上下文
 * @returns R2 存储桶中对应路径的文件内容
 */
export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, params } = context;
  
  // params 结构取决于文件名。[[path]].ts 会将所有路径参数合并为一个数组。
  // 例如：对于请求 /wasm/file.wasm，params.path = ['wasm', 'file.wasm']
  const r2Key = params.path.join('/');

  if (!env.R2_WASM_BUCKET) {
    return new Response('R2 binding not configured', { status: 500 });
  }

  // 尝试从 R2 获取对象
  const object = await env.R2_WASM_BUCKET.get(r2Key);

  if (object === null) {
    return new Response(`WASM artifact not found: ${r2Key}`, { status: 404 });
  }
  
  // 成功找到文件，返回文件内容。
  // R2 Object 包含了 ContentType，无需手动设置
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  
  // 强制设置 Content-Type 为 application/wasm (如果 R2 默认设置不正确)
  if (r2Key.endsWith('.wasm')) {
      headers.set('Content-Type', 'application/wasm');
  }

  return new Response(object.body, {
    headers,
  });
};