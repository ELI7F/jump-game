const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/users', require('./routes/users'));
app.use('/api/availability', require('./routes/availability'));
app.use('/api/slots', require('./routes/slots'));
app.use('/api/bookings', require('./routes/bookings'));

app.get('/health', (_, res) => res.json({ status: 'ok' }));

const PORT = 4000;
app.listen(PORT, () => {
  console.log(`🚀 Scheduly backend running on http://localhost:${PORT}`);
});
