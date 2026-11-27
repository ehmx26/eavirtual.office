const GRAPH_VERSION = 'v27.0';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { FB_PAGE_ID, FB_PAGE_ACCESS_TOKEN } = process.env;
  if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    return res.status(500).json({ ok: false, error: 'Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN' });
  }

  try {
    const { message, imageUrl, scheduledPublishTime } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ ok: false, error: 'Post message is required' });
    }

    const endpoint = imageUrl ? `${FB_PAGE_ID}/photos` : `${FB_PAGE_ID}/feed`;
    const payload = { access_token: FB_PAGE_ACCESS_TOKEN };

    if (imageUrl) {
      payload.url = String(imageUrl).trim();
      payload.caption = String(message).trim();
    } else {
      payload.message = String(message).trim();
    }

    if (scheduledPublishTime) {
      payload.published = false;
      payload.scheduled_publish_time = Number(scheduledPublishTime);
    }

    const fbRes = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    return res.status(200).json({ ok: true, postId: data.id || data.post_id, raw: data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
