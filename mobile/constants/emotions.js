// The built-in emotions. Diary entries store these ids, so never renumber or
// reuse one: add new emotions at the end.
// [id, name, icon, color, category, sort_order]
const ROWS = [
  [1, 'Neutral', '😐', '#9ca3af', 'Neutral', 1],
  [2, 'Meh', '😶', '#9ca3af', 'Neutral', 2],
  [3, 'Fine', '🙂', '#9ca3af', 'Neutral', 3],
  [4, 'Joyful', '😁', '#f59e0b', 'Happy', 1],
  [5, 'Warm', '🤗', '#f59e0b', 'Happy', 2],
  [6, 'Touched', '🥹', '#f59e0b', 'Happy', 3],
  [7, 'Amused', '😂', '#f59e0b', 'Happy', 4],
  [8, 'Hilarious', '🤣', '#f59e0b', 'Happy', 5],
  [9, 'In love', '😍', '#f59e0b', 'Happy', 6],
  [10, 'Curious', '🤔', '#3b82f6', 'Interested', 1],
  [11, 'Puzzled', '😵', '#3b82f6', 'Interested', 2],
  [12, 'Bored', '😑', '#3b82f6', 'Interested', 3],
  [13, 'Mind-blown', '🤯', '#3b82f6', 'Interested', 4],
  [14, 'Surprised', '😮', '#8b5cf6', 'Surprised', 1],
  [15, 'Astonished', '😲', '#8b5cf6', 'Surprised', 2],
  [16, 'Speechless', '🫢', '#8b5cf6', 'Surprised', 3],
  [17, 'Shocked', '😱', '#8b5cf6', 'Surprised', 4],
  [18, 'Disappointed', '🙁', '#6b7280', 'Sad', 1],
  [19, 'Sad', '😔', '#6b7280', 'Sad', 2],
  [20, 'Distressed', '😣', '#6b7280', 'Sad', 3],
  [21, 'Tearful', '😢', '#6b7280', 'Sad', 4],
  [22, 'Devastated', '😭', '#6b7280', 'Sad', 5],
  [23, 'Indifferent', '😶', '#10b981', 'Disgusted', 1],
  [24, 'Uncomfortable', '😬', '#10b981', 'Disgusted', 2],
  [25, 'Disgusted', '🤢', '#10b981', 'Disgusted', 3],
  [26, 'Revolted', '🤮', '#10b981', 'Disgusted', 4],
  [27, 'Anxious', '😟', '#f97316', 'Afraid', 1],
  [28, 'Afraid', '😰', '#f97316', 'Afraid', 2],
  [29, 'Scared', '🫣', '#f97316', 'Afraid', 3],
  [30, 'Horrified', '😱', '#f97316', 'Afraid', 4],
  [31, 'Frustrated', '😤', '#ef4444', 'Angry', 1],
  [32, 'Irritated', '😾', '#ef4444', 'Angry', 2],
  [33, 'Angry', '😡', '#ef4444', 'Angry', 3],
  [34, 'Furious', '🤬', '#ef4444', 'Angry', 4],
]

export const EMOTIONS = ROWS.map(([id, name, icon, color, category, sort_order]) =>
  ({ id, name, icon, color, category, sort_order }))
