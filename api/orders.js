import { readJsonBody, sendJson } from './_lib/auth.js';
import { getDb } from './_lib/db.js';
import { createRepositories } from './_lib/repositories.js';

export default async function handler(req, res) {
  try {
    const client = await getDb();
    const repos = createRepositories(client);

    if (req.method === 'GET') {
      const url = new URL(req.url, 'http://localhost');
      const code = url.searchParams.get('code') || '';
      const status = await repos.getOrderStatusByCode(code);
      return sendJson(res, 200, status);
    }

    if (req.method === 'POST') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON request body.' });
      }
      const result = await repos.createOrder(body);
      return sendJson(res, 201, result);
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendJson(res, status, { error: err.message || 'Order request failed.' });
  }
}
