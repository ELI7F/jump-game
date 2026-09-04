const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/:username', (req, res) => {
  const user = db.getUserByUsername(req.params.username);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(db.getBookings(user.id));
});

router.post('/', (req, res) => {
  const { username, booker_name, booker_email, booking_date, start_time, end_time } = req.body;

  if (!username || !booker_name || !booker_email || !booking_date || !start_time || !end_time) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(booker_email)) {
    return res.status(400).json({ error: 'Invalid email address' });
  }

  const user = db.getUserByUsername(username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (db.hasConflict(user.id, booking_date, start_time, end_time)) {
    return res.status(409).json({ error: 'This time slot is already booked' });
  }

  const booking = db.createBooking({
    user_id: user.id,
    booker_name,
    booker_email,
    booking_date,
    start_time,
    end_time
  });

  res.status(201).json({ ...booking, username });
});

module.exports = router;
