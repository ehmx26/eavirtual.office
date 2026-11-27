import crypto from 'crypto';

export const config = {
  api: {
    bodyParser: false
  }
};

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  const { FB_APP_SECRET, FB_VERIFY_TOKEN } = process.env;

  if (req.method === 'GET') {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && FB_VERIFY_TOKEN && token === FB_VERIFY_TOKEN) {
      return res.status(200).send(challenge);
    }
    return res.sendStatus(403);
  }

  if (req.method === 'POST') {
    const rawBody = await readRawBody(req);
    if (FB_APP_SECRET) {
      const sigHeader = req.headers['x-hub-signature-256'];
      const expected =
        'sha256=' + crypto.createHmac('sha256', FB_APP_SECRET).update(rawBody).digest('hex');
      if (!sigHeader || sigHeader.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sigHeader), Buffer.from(expected))) {
        return res.sendStatus(401);
      }
    }

    console.log('[EA Virtual Office Webhook]', rawBody.toString('utf8'));
    return res.sendStatus(200);
  }

  return res.sendStatus(405);
}
