import { sendJson } from './_lib/auth.js';
import { getDb } from './_lib/db.js';
import { createRepositories } from './_lib/repositories.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const client = await getDb();
    const repos = createRepositories(client);
    const [settings, menuItems] = await Promise.all([
      repos.getSettings(),
      repos.listMenuItems(),
    ]);
    const categories = Array.from(new Set(menuItems.map((i) => i.category)));

    return sendJson(res, 200, { settings, categories, menuItems });
  } catch (err) {
    const status = err.statusCode || 500;
    return sendJson(res, status, { error: err.message || 'Unable to load storefront.' });
  }
}
