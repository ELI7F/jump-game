const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/:username', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(db.getAvailability(user.id));
});

router.post('/:username', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { availability, meeting_duration } = req.body;
  if (!Array.isArray(availability)) {
    return res.status(400).json({ error: 'availability must be an array' });
  }

  if (meeting_duration) db.updateUserDuration(user.id, meeting_duration);
  db.replaceAvailability(user.id, availability);
  res.json({ success: true });
});

module.exports = router;
