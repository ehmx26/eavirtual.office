export default function handler(_req, res) {
  const { FB_PAGE_ID, FB_PAGE_ACCESS_TOKEN } = process.env;
  return res.status(200).json({
    ok: true,
    service: 'EA Virtual Office API (Vercel)',
    pageId: FB_PAGE_ID || null,
    pageConfigured: Boolean(FB_PAGE_ID && FB_PAGE_ACCESS_TOKEN)
  });
}
