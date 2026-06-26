import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

function getNext14Days() {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
}

function dateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

export default function BookingPage() {
  const { username } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [availability, setAvailability] = useState([]);
  const [selectedDate, setSelectedDate] = useState(null);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [form, setForm] = useState({ name: '', email: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/users/${username}`)
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then(u => { setUser(u); })
      .catch(() => setNotFound(true));
    fetch(`/api/availability/${username}`).then(r => r.json()).then(setAvailability);
  }, [username]);

  async function selectDate(d) {
    setSelectedDate(d);
    setSelectedSlot(null);
    setError('');
    const res = await fetch(`/api/slots/${username}?date=${dateStr(d)}`);
    const data = await res.json();
    setSlots(data);
  }

  function isDayAvailable(d) {
    return availability.some(a => a.day_of_week === d.getDay());
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedSlot || !form.name || !form.email) return;
    setSubmitting(true);
    setError('');

    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        booker_name: form.name,
        booker_email: form.email,
        booking_date: dateStr(selectedDate),
        start_time: selectedSlot.start_time,
        end_time: selectedSlot.end_time
      })
    });

    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Booking failed');
      setSubmitting(false);
      return;
    }

    navigate('/confirmation', { state: { booking: data, hostName: user.name } });
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">User not found</h1>
          <p className="text-gray-500">The booking link <code className="bg-gray-100 px-2 py-1 rounded">/book/{username}</code> doesn't exist.</p>
        </div>
      </div>
    );
  }

  const days14 = getNext14Days();

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white py-10 px-4">
      <div className="max-w-3xl mx-auto">
        {/* Host Card */}
        {user && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-6 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 font-bold text-xl">
              {user.name[0]}
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">{user.name}</h1>
              <p className="text-gray-500 text-sm">{user.meeting_duration}-minute meeting</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Date Picker */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Select a Date</h2>
            <div className="grid grid-cols-7 gap-1 mb-2">
              {['S','M','T','W','T','F','S'].map((d,i) => (
                <div key={i} className="text-center text-xs text-gray-400 font-medium py-1">{d}</div>
              ))}
            </div>
            <div className="space-y-1">
              {/* Pad first week */}
              {(() => {
                const firstDay = days14[0].getDay();
                const cells = [];
                for (let i = 0; i < firstDay; i++) cells.push(<div key={`pad-${i}`} />);
                days14.forEach(d => {
                  const avail = isDayAvailable(d);
                  const isSelected = selectedDate && dateStr(d) === dateStr(selectedDate);
                  cells.push(
                    <button
                      key={dateStr(d)}
                      disabled={!avail}
                      onClick={() => selectDate(d)}
                      className={`w-full aspect-square rounded-lg text-sm font-medium transition-colors ${
                        isSelected
                          ? 'bg-brand-600 text-white'
                          : avail
                          ? 'hover:bg-brand-100 text-gray-800'
                          : 'text-gray-300 cursor-not-allowed'
                      }`}
                    >
                      {d.getDate()}
                    </button>
                  );
                });
                return (
                  <div className="grid grid-cols-7 gap-1">
                    {cells}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Slots + Form */}
          <div className="space-y-4">
            {selectedDate && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-base font-semibold text-gray-900 mb-1">
                  {DAYS_LONG[selectedDate.getDay()]}, {MONTHS[selectedDate.getMonth()]} {selectedDate.getDate()}
                </h2>
                <p className="text-xs text-gray-400 mb-4">Select a time slot</p>
                {slots.length === 0 ? (
                  <p className="text-sm text-gray-400 text-center py-6">No available slots for this day</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {slots.map(slot => (
                      <button
                        key={slot.start_time}
                        onClick={() => { setSelectedSlot(slot); setError(''); }}
                        className={`py-2 px-3 rounded-lg text-sm font-medium border transition-colors ${
                          selectedSlot?.start_time === slot.start_time
                            ? 'bg-brand-600 text-white border-brand-600'
                            : 'border-gray-200 text-gray-700 hover:border-brand-500 hover:text-brand-600'
                        }`}
                      >
                        {slot.start_time}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {selectedSlot && (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="text-base font-semibold text-gray-900 mb-4">Your Details</h2>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      placeholder="Jane Smith"
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 block mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="jane@example.com"
                      className="w-full border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                  {error && (
                    <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
                  )}
                  <div className="bg-brand-50 rounded-lg px-4 py-3 text-sm text-brand-700">
                    <strong>{selectedDate && DAYS_LONG[selectedDate.getDay()]}</strong>,{' '}
                    {selectedDate && `${MONTHS[selectedDate.getMonth()]} ${selectedDate.getDate()}`}{' '}
                    · {selectedSlot.start_time}–{selectedSlot.end_time}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-3 bg-brand-600 text-white rounded-xl font-medium hover:bg-brand-700 transition-colors disabled:opacity-60"
                  >
                    {submitting ? 'Booking…' : 'Confirm Booking'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
