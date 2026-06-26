const express = require('express');
const router = express.Router();
const db = require('../db');

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(m) {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

router.get('/:username', (req, res) => {
  const { date } = req.query;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'date query param required (YYYY-MM-DD)' });
  }

  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const dayOfWeek = new Date(date + 'T12:00:00').getDay();
  const avail = db.getAvailability(user.id).find(a => a.day_of_week === dayOfWeek);
  if (!avail) return res.json([]);

  const duration = user.meeting_duration || 30;
  const startMin = timeToMinutes(avail.start_time);
  const endMin = timeToMinutes(avail.end_time);

  const allSlots = [];
  for (let t = startMin; t + duration <= endMin; t += duration) {
    allSlots.push({ start_time: minutesToTime(t), end_time: minutesToTime(t + duration) });
  }

  const existing = db.getBookingsForDate(user.id, date);
  const freeSlots = allSlots.filter(slot => {
    return !existing.some(b => slot.start_time < b.end_time && slot.end_time > b.start_time);
  });

  res.json(freeSlots);
});

module.exports = router;
