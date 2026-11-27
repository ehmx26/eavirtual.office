import crypto from 'crypto';
import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3000;
const GRAPH_VERSION = 'v27.0';

const {
  FB_PAGE_ID,
  FB_PAGE_ACCESS_TOKEN,
  FB_APP_SECRET,
  FB_VERIFY_TOKEN,
  ALLOWED_ORIGIN = '*'
} = process.env;

app.use(cors({ origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN }));

// Preserve raw bytes so Meta webhook X-Hub-Signature-256 can be verified accurately
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    }
  })
);

function graphUrl(path) {
  return `https://graph.facebook.com/${GRAPH_VERSION}/${path.replace(/^\/+/, '')}`;
}

function verifyWebhookSignature(req) {
  if (!FB_APP_SECRET) return true;
  const sigHeader = req.get('x-hub-signature-256');
  if (!sigHeader || !req.rawBody) return false;
  const expected =
    'sha256=' + crypto.createHmac('sha256', FB_APP_SECRET).update(req.rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(sigHeader), Buffer.from(expected));
  } catch {
    return false;
  }
}

// Health check for EA Virtual Office ("Test /health")
app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'EA Virtual Office API',
    pageId: FB_PAGE_ID || null,
    pageConfigured: Boolean(FB_PAGE_ID && FB_PAGE_ACCESS_TOKEN)
  });
});

// Publish immediately or schedule a post to The Worship Room (Cindy)
app.post('/api/fb/publish', async (req, res) => {
  try {
    if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
      return res.status(500).json({ ok: false, error: 'Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN' });
    }

    const { message, imageUrl, scheduledPublishTime } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ ok: false, error: 'Post message is required' });
    }

    const endpoint = imageUrl ? `${FB_PAGE_ID}/photos` : `${FB_PAGE_ID}/feed`;
    const payload = {
      access_token: FB_PAGE_ACCESS_TOKEN
    };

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

    const fbRes = await fetch(graphUrl(endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    res.json({ ok: true, postId: data.id || data.post_id, raw: data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Reply to a comment or send a Messenger reply (Kc / Emily)
app.post('/api/fb/reply', async (req, res) => {
  try {
    if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
      return res.status(500).json({ ok: false, error: 'Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN' });
    }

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

    const fbRes = await fetch(graphUrl(endpoint), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    res.json({ ok: true, result: data });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Daily performance monitor for The Worship Room (Cindy)
app.get('/api/fb/monitor', async (_req, res) => {
  try {
    if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
      return res.status(500).json({ ok: false, error: 'Missing FB_PAGE_ID or FB_PAGE_ACCESS_TOKEN' });
    }

    const fields = 'id,message,created_time,permalink_url,shares,reactions.summary(true),comments.summary(true)';
    const url = `${graphUrl(`${FB_PAGE_ID}/posts`)}?fields=${encodeURIComponent(fields)}&limit=10&access_token=${encodeURIComponent(FB_PAGE_ACCESS_TOKEN)}`;

    const fbRes = await fetch(url);
    const data = await fbRes.json();
    if (!fbRes.ok) {
      return res.status(fbRes.status).json({ ok: false, error: data.error || data });
    }

    res.json({ ok: true, posts: data.data || [] });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Meta Webhook verification challenge (GET)
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && FB_VERIFY_TOKEN && token === FB_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// Meta Webhook event receiver (POST)
app.post('/webhook', (req, res) => {
  if (!verifyWebhookSignature(req)) {
    return res.sendStatus(401);
  }
  console.log('[EA Virtual Office Webhook]', JSON.stringify(req.body));
  res.sendStatus(200);
});

app.listen(PORT, () => {
  console.log(`EA Virtual Office API listening on port ${PORT}`);
});
