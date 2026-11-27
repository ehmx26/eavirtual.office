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
    const { commentId, recipientId, message } = req.body || {};
    if (!message || (!commentId && !recipientId)) {
      return res.status(400).json({ ok: false, error: 'Provide message and commentId or recipientId' });
    }

    const endpoint = commentId ? `${commentId}/comments` : `${FB_PAGE_ID}/messages`;
    const payload = commentId
      ? { message: String(message).trim(), access_token: FB_PAGE_ACCESS_TOKEN }
      : {
          recipient: { id: String(recipientId).trim() },
          message: { text: String(message).trim() },
          messaging_type: 'RESPONSE',
          access_token: FB_PAGE_ACCESS_TOKEN
        };

    const fbRes = await fetch(`https://graph.facebook.com/${GRAPH_VERSION}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    return res.status(200).json({ ok: true, result: data });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
