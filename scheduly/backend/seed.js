const db = require('./db');

db.reset();

// Create demo user
const user = db.upsertUser({
  username: 'alex',
  name: 'Alex Johnson',
  email: 'alex@example.com',
  meeting_duration: 30
});

// Availability: Mon–Fri (1–5), 09:00–17:00
const slots = [];
for (let day = 1; day <= 5; day++) {
  slots.push({ day_of_week: day, start_time: '09:00', end_time: '17:00' });
}
db.replaceAvailability(user.id, slots);

// Pre-existing bookings today to demo double-booking prevention
const today = new Date().toISOString().slice(0, 10);
db.createBooking({ user_id: user.id, booker_name: 'Jane Smith', booker_email: 'jane@example.com', booking_date: today, start_time: '10:00', end_time: '10:30' });
db.createBooking({ user_id: user.id, booker_name: 'Bob Lee',   booker_email: 'bob@example.com',  booking_date: today, start_time: '14:00', end_time: '14:30' });

console.log('✅ Seed complete!');
console.log('   User: alex | 30min slots | Mon–Fri 09:00–17:00');
console.log(`   Pre-booked today (${today}): 10:00–10:30 and 14:00–14:30`);
