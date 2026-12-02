import { Router } from 'express';
import mongoose from 'mongoose';
import Task, { PRIORITIES } from '../models/Task.js';
import requireAuth from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// The client sends its own local date as ?today=YYYY-MM-DD so that
// "due today" and "overdue" follow the user's timezone, not the server's.
function resolveToday(value) {
  return DATE_RE.test(value) ? value : new Date().toISOString().slice(0, 10);
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildQuery(ownerId, { filter, priority, search, today }) {
  const query = { owner: ownerId };

  switch (filter) {
    case 'open':
      query.completed = false;
      break;
    case 'completed':
      query.completed = true;
      break;
    case 'today':
      query.completed = false;
      query.dueDate = today;
      break;
    case 'overdue':
      query.completed = false;
      query.dueDate = { $ne: null, $lt: today };
      break;
    // 'all' or anything else: no extra conditions
  }

  if (PRIORITIES.includes(priority)) {
    query.priority = priority;
  }

  const term = String(search ?? '').trim();
  if (term) {
    const pattern = new RegExp(escapeRegex(term), 'i');
    query.$or = [{ title: pattern }, { notes: pattern }];
  }

  return query;
}

// priorityRank: 0 = high, 1 = medium, 2 = low
// hasDue: 1 when a due date is set, so tasks without one go last
const SORTS = {
  newest: { createdAt: -1 },
  due: { hasDue: -1, dueDate: 1, createdAt: -1 },
  priority: { priorityRank: 1, createdAt: -1 },
};

// Only these fields can be set from the request body.
// owner is never taken from the client.
function pickTaskFields(body = {}) {
  const fields = {};
  if (body.title !== undefined) fields.title = String(body.title ?? '');
  if (body.notes !== undefined) fields.notes = String(body.notes ?? '');
  if (body.priority !== undefined) fields.priority = String(body.priority).toLowerCase();
  if (body.dueDate !== undefined) fields.dueDate = body.dueDate ? String(body.dueDate) : null;
  if (body.completed !== undefined) fields.completed = body.completed === true;
  return fields;
}

const notFound = (res) => res.status(404).json({ message: 'Task not found.' });

router.get('/', async (req, res) => {
  const today = resolveToday(req.query.today);
  const ownerId = new mongoose.Types.ObjectId(req.userId);
  const match = buildQuery(ownerId, { ...req.query, today });
  const sort = SORTS[req.query.sort] || SORTS.newest;

  const tasks = await Task.aggregate([
    { $match: match },
    {
      $addFields: {
        priorityRank: { $indexOfArray: [PRIORITIES, '$priority'] },
        hasDue: { $cond: [{ $ifNull: ['$dueDate', false] }, 1, 0] },
      },
    },
    { $sort: sort },
    { $project: { priorityRank: 0, hasDue: 0, __v: 0 } },
  ]);

  res.json(tasks);
});

router.get('/stats', async (req, res) => {
  const today = resolveToday(req.query.today);
  const owner = req.userId;

  const [total, completed, dueToday, overdue, highPriority] = await Promise.all([
    Task.countDocuments({ owner }),
    Task.countDocuments({ owner, completed: true }),
    Task.countDocuments({ owner, completed: false, dueDate: today }),
    Task.countDocuments({ owner, completed: false, dueDate: { $ne: null, $lt: today } }),
    Task.countDocuments({ owner, completed: false, priority: 'high' }),
  ]);

  res.json({
    total,
    open: total - completed,
    completed,
    today: dueToday,
    overdue,
    highPriority,
  });
});

router.post('/', async (req, res) => {
  const fields = pickTaskFields(req.body);

  if (!fields.title?.trim()) {
    return res.status(400).json({ message: 'Please give the task a title.' });
  }

  const task = await Task.create({ ...fields, owner: req.userId });
  res.status(201).json(task);
});

router.put('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  // Matching on owner as well as _id is what keeps users out of each other's tasks.
  const task = await Task.findOne({ _id: req.params.id, owner: req.userId });
  if (!task) return notFound(res);

  const fields = pickTaskFields(req.body);
  if ('title' in fields && !fields.title.trim()) {
    return res.status(400).json({ message: 'The task title cannot be empty.' });
  }

  task.set(fields);
  await task.save();
  res.json(task);
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

  const task = await Task.findOneAndDelete({ _id: req.params.id, owner: req.userId });
  if (!task) return notFound(res);

  res.json({ message: 'Task deleted.', id: task.id });
});

export default router;
