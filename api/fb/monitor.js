const GRAPH_VERSION = 'v27.0';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { FB_PAGE_ID, FB_PAGE_ACCESS_TOKEN } = process.env;
  if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    return res.status(500).json({ ok: false, error: 'Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN' });
  }

  try {
    const fields = 'id,message,created_time,permalink_url,shares,reactions.summary(true),comments.summary(true)';
    const url = `https://graph.facebook.com/${GRAPH_VERSION}/${FB_PAGE_ID}/posts?fields=${encodeURIComponent(fields)}&limit=10&access_token=${encodeURIComponent(FB_PAGE_ACCESS_TOKEN)}`;

    const fbRes = await fetch(url);
    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    return res.status(200).json({ ok: true, posts: data.data || [] });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
