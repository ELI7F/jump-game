const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'data.json');

const INITIAL = {
  users: [],
  availability: [],
  bookings: [],
  _seq: { users: 0, availability: 0, bookings: 0 }
};

function load() {
  if (!fs.existsSync(DB_FILE)) return JSON.parse(JSON.stringify(INITIAL));
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function save(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function nextId(data, table) {
  data._seq[table] = (data._seq[table] || 0) + 1;
  return data._seq[table];
}

const db = {
  // Users
  getUserByUsername(username) {
    return load().users.find(u => u.username === username) || null;
  },

  upsertUser(user) {
    const data = load();
    const idx = data.users.findIndex(u => u.username === user.username);
    if (idx >= 0) {
      data.users[idx] = { ...data.users[idx], ...user };
    } else {
      user.id = nextId(data, 'users');
      data.users.push(user);
    }
    save(data);
    return data.users.find(u => u.username === user.username);
  },

  updateUserDuration(userId, duration) {
    const data = load();
    const u = data.users.find(u => u.id === userId);
    if (u) u.meeting_duration = duration;
    save(data);
  },

  // Availability
  getAvailability(userId) {
    return load().availability.filter(a => a.user_id === userId);
  },

  replaceAvailability(userId, slots) {
    const data = load();
    data.availability = data.availability.filter(a => a.user_id !== userId);
    for (const slot of slots) {
      data.availability.push({
        id: nextId(data, 'availability'),
        user_id: userId,
        day_of_week: slot.day_of_week,
        start_time: slot.start_time,
        end_time: slot.end_time
      });
    }
    save(data);
  },

  // Bookings
  getBookings(userId) {
    const data = load();
    return data.bookings
      .filter(b => b.user_id === userId)
      .sort((a, b) => a.booking_date.localeCompare(b.booking_date) || a.start_time.localeCompare(b.start_time));
  },

  getBookingsForDate(userId, date) {
    return load().bookings.filter(b => b.user_id === userId && b.booking_date === date);
  },

  hasConflict(userId, date, startTime, endTime) {
    const bookings = db.getBookingsForDate(userId, date);
    return bookings.some(b => startTime < b.end_time && endTime > b.start_time);
  },

  createBooking(booking) {
    const data = load();
    booking.id = nextId(data, 'bookings');
    booking.created_at = new Date().toISOString();
    data.bookings.push(booking);
    save(data);
    return booking;
  },

  // Reset all data
  reset() {
    save(JSON.parse(JSON.stringify(INITIAL)));
  }
};

module.exports = db;
