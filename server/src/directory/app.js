import { timingSafeEqual } from 'node:crypto';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { getConfig } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOwner } from '../middleware/roles.js';
import { errorHandler } from '../middleware/errorHandler.js';
import projects from '../routes/projects.js';
import clients from '../routes/clients.js';
import { loadGithubSettings } from '../services/github/index.js';
import { resolveWorkspace } from './resolveWorkspace.js';

export function createDirectoryApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  app.get('/health', (_req, res) => res.json({ ok: true }));
  app.post('/internal/codex/resolve', async (req, res, next) => {
    const token = getConfig().directory.token;
    const actual = Buffer.from(req.get('authorization') || '');
    const expected = Buffer.from(`Bearer ${token}`);
    if (!token || actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
      return res.sendStatus(401);
    }
    const { workspace, repository, projectId } = req.body ?? {};
    if (typeof workspace !== 'string' || !/^[a-z0-9][a-z0-9-]{0,59}$/.test(workspace) || workspace === 'all-projects' ||
        (repository !== undefined && typeof repository !== 'string') ||
        (projectId !== undefined && (typeof projectId !== 'string' || !/^[a-f0-9]{24}$/.test(projectId)))) {
      return res.status(400).json({ error: 'Некорректная привязка проекта' });
    }
    try {
      return res.json(await resolveWorkspace({ workspace, repository, projectId }));
    } catch (error) {
      return next(error);
    }
  });
  app.use('/api/projects', requireAuth, requireOwner, async (req, _res, next) => {
    try {
      if (req.method === 'POST' || req.method === 'PATCH') await loadGithubSettings();
      next();
    } catch (error) {
      next(error);
    }
  }, projects);
  app.use('/api/clients', requireAuth, requireOwner, clients);
  const dist = new URL('../../../client/dist/', import.meta.url);
  app.use('/assets', express.static(fileURLToPath(new URL('assets/', dist))));
  app.get(/^\/directory(?:\/.*)?$/, (_req, res) => res.sendFile(fileURLToPath(new URL('index.html', dist))));
  app.use(errorHandler);
  return app;
}
