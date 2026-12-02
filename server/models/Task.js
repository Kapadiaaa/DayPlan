import mongoose from 'mongoose';

export const PRIORITIES = ['high', 'medium', 'low'];

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please give the task a title.'],
      trim: true,
      maxlength: [140, 'Title must be 140 characters or fewer.'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Notes must be 2000 characters or fewer.'],
    },
    priority: {
      type: String,
      lowercase: true,
      enum: { values: PRIORITIES, message: 'Priority must be high, medium or low.' },
      default: 'medium',
    },
    // Stored as a plain YYYY-MM-DD string. It has no time or timezone,
    // so "due today" means the same thing wherever the user is.
    dueDate: {
      type: String,
      default: null,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Due date must be in YYYY-MM-DD format.'],
    },
    completed: {
      type: Boolean,
      default: false,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Task', taskSchema);
