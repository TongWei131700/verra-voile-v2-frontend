// Keep the integration test independent of the original production catalog.
const upstream = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url) === 'https://europewedding.cn/api/products/wine') {
    return Response.json({ success: true, data: { products: [] } });
  }
  return upstream(url, options);
};
