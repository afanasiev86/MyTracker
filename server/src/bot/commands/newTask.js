import Task from '../../models/Task.js';
import { projectExists } from '../../services/store/projects.js';

// /new <проект> <заголовок>: создать задачу из чата
export async function newTaskCommand(args) {
  const [project, ...words] = args;
  const title = words.join(' ');
  if (!project || !title) return 'Формат: /new <проект> <заголовок>';
  const record = await projectExists(project);
  if (!record) {
    return `Проект «${project}» не найден. Создайте его в CRM или проверьте slug.`;
  }
  const task = await Task.create({ project, projectId: record._id, title });
  return `Создана задача ${task._id}\n${project}: ${title}`;
}
