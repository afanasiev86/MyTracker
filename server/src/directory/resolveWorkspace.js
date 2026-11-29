import Project from '../models/Project.js';
import { uniqueSlug } from '../services/projects/slug.js';
import { repositoryKey } from './repository.js';

const view = (project) => ({ id: String(project._id), name: project.name });

export async function resolveWorkspace({ workspace, repository, projectId }) {
  const linked = await Project.findOne({ codexWorkspaces: workspace }).lean();
  if (linked) {
    if (projectId && String(linked._id) !== projectId) return { status: 'conflict', candidates: [view(linked)] };
    return { status: 'linked', project: view(linked) };
  }

  const key = repositoryKey(repository);
  const projects = await Project.find().select('name slug repoUrl').lean();
  const matches = key ? projects.filter((project) => repositoryKey(project.repoUrl) === key) : [];
  const candidate = projectId ? projects.find((project) => String(project._id) === projectId) : matches[0];
  if (projectId && !candidate) return { status: 'conflict', candidates: matches.map(view) };
  if (!projectId && matches.length > 1) return { status: 'conflict', candidates: matches.map(view) };

  if (candidate) {
    try {
      const project = await Project.findByIdAndUpdate(candidate._id,
        { $addToSet: { codexWorkspaces: workspace } }, { new: true }).lean();
      if (project) return { status: 'linked', project: view(project) };
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    const winner = await Project.findOne({ codexWorkspaces: workspace }).lean();
    if (winner && String(winner._id) === String(candidate._id)) return { status: 'linked', project: view(winner) };
    return { status: 'conflict', candidates: winner ? [view(winner)] : [] };
  }

  // Keep MyTracker slugs unique without using slug equality as evidence of identity.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const slug = await uniqueSlug(workspace);
    try {
      const project = await Project.create({
        slug, name: workspace, codexWorkspaces: [workspace],
        ...(key && { repoUrl: `https://${key}` }),
      });
      return { status: 'linked', project: view(project) };
    } catch (error) {
      if (error.code !== 11000) throw error;
      const winner = await Project.findOne({ codexWorkspaces: workspace }).lean();
      if (winner) return { status: 'linked', project: view(winner) };
    }
  }
  return { status: 'conflict', candidates: [] };
}
