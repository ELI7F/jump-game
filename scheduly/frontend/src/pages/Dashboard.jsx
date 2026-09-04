import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const USERNAME = 'alex';

function formatDate(dateStr) {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
  });
}

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [availability, setAvailability] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [duration, setDuration] = useState(30);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/users/${USERNAME}`).then(r => r.json()).then(u => {
      setUser(u);
      setDuration(u.meeting_duration);
    });
    fetch(`/api/availability/${USERNAME}`).then(r => r.json()).then(setAvailability);
    fetch(`/api/bookings/${USERNAME}`).then(r => r.json()).then(setBookings);
  }, []);

  function isDayEnabled(day) {
    return availability.some(a => a.day_of_week === day);
  }

  function getSlot(day) {
    return availability.find(a => a.day_of_week === day) || { start_time: '09:00', end_time: '17:00' };
  }

  function toggleDay(day) {
    if (isDayEnabled(day)) {
      setAvailability(availability.filter(a => a.day_of_week !== day));
    } else {
      setAvailability([...availability, { day_of_week: day, start_time: '09:00', end_time: '17:00' }]);
    }
  }

  function updateSlot(day, field, value) {
    setAvailability(availability.map(a =>
      a.day_of_week === day ? { ...a, [field]: value } : a
    ));
  }

  async function handleSave() {
    setSaving(true);
    await fetch(`/api/availability/${USERNAME}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ availability, meeting_duration: duration })
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  const bookingLink = `${window.location.origin}/book/${USERNAME}`;
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = bookings.filter(b => b.booking_date >= today);

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <span className="text-xl font-bold text-gray-900">Scheduly</span>
          </div>
          {user && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-semibold text-sm">
                {user.name[0]}
              </div>
              <span className="text-sm font-medium text-gray-700">{user.name}</span>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
        {/* Booking Link Card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Your Booking Link</h2>
          <div className="flex items-center gap-3">
            <div className="flex-1 bg-brand-50 rounded-lg px-4 py-3 text-brand-700 font-medium text-sm truncate">
              {bookingLink}
            </div>
            <button
              onClick={() => { navigator.clipboard.writeText(bookingLink); }}
              className="px-4 py-3 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 transition-colors"
            >
              Copy
            </button>
            <Link
              to={`/book/${USERNAME}`}
              className="px-4 py-3 border border-brand-600 text-brand-600 rounded-lg text-sm font-medium hover:bg-brand-50 transition-colors"
            >
              Preview
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Availability Settings */}
          <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Availability</h2>
            <p className="text-sm text-gray-500 mb-6">Set your weekly availability windows</p>

            {/* Duration */}
            <div className="mb-6">
              <label className="text-sm font-medium text-gray-700 block mb-2">Meeting Duration</label>
              <div className="flex gap-2">
                {[15, 30, 60].map(d => (
                  <button
                    key={d}
                    onClick={() => setDuration(d)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      duration === d
                        ? 'bg-brand-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {d} min
                  </button>
                ))}
              </div>
            </div>

            {/* Days */}
            <div className="space-y-3">
              {DAYS.map((day, idx) => {
                const enabled = isDayEnabled(idx);
                const slot = getSlot(idx);
                return (
                  <div key={idx} className="flex items-center gap-4">
                    <button
                      onClick={() => toggleDay(idx)}
                      className={`w-14 text-sm font-medium py-1 rounded-md transition-colors ${
                        enabled ? 'bg-brand-100 text-brand-700' : 'text-gray-400'
                      }`}
                    >
                      {day}
                    </button>
                    {enabled ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={slot.start_time}
                          onChange={e => updateSlot(idx, 'start_time', e.target.value)}
                          className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                        <span className="text-gray-400 text-sm">–</span>
                        <input
                          type="time"
                          value={slot.end_time}
                          onChange={e => updateSlot(idx, 'end_time', e.target.value)}
                          className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                        />
                      </div>
                    ) : (
                      <span className="text-sm text-gray-400">Unavailable</span>
                    )}
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="mt-6 w-full py-3 bg-brand-600 text-white rounded-xl font-medium hover:bg-brand-700 transition-colors disabled:opacity-60"
            >
              {saving ? 'Saving…' : saved ? '✓ Saved!' : 'Save Availability'}
            </button>
          </div>

          {/* Upcoming Bookings */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Upcoming</h2>
            <p className="text-sm text-gray-500 mb-4">{upcoming.length} meeting{upcoming.length !== 1 ? 's' : ''}</p>

            {upcoming.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">No upcoming bookings</p>
            ) : (
              <div className="space-y-3">
                {upcoming.slice(0, 8).map(b => (
                  <div key={b.id} className="border border-gray-100 rounded-xl p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-900">{b.booker_name}</span>
                      <span className="text-xs text-brand-600 font-medium">{b.start_time}–{b.end_time}</span>
                    </div>
                    <p className="text-xs text-gray-500">{formatDate(b.booking_date)}</p>
                    <p className="text-xs text-gray-400 truncate">{b.booker_email}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
