import Project from '../models/Project.js';
import Task from '../models/Task.js';

export async function backfillTaskProjectIds() {
  for await (const { _id, slug } of Project.find().select('slug').lean().cursor()) {
    await Task.updateMany({ project: slug, projectId: null }, { $set: { projectId: _id } }, { timestamps: false });
  }
  return Task.countDocuments({ projectId: null });
}
