const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const morgan = require('morgan');
const apiRoutes = require('./routes/apiRoutes');
const { setSocketIO, runSimulationTick } = require('./services/elevatorEngine');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] } });

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
setSocketIO(io);
app.use('/api', apiRoutes);

app.get('/health', (req, res) => res.json({
  status: 'UP', timestamp: new Date(), service: 'Elevator Request System API',
  mode: 'standalone-in-memory'
}));

const PORT = process.env.PORT || 5000;
const transitDelay = parseInt(process.env.FLOOR_TRANSIT_DELAY_MS || '1500');

server.listen(PORT, () => {
  console.log('=======================================================');
  console.log('🚀 Elevator System Backend running on port ' + PORT);
  console.log('📡 WebSocket Gateway ready via Socket.IO');
  console.log('🧠 Standalone mode: no Docker/PostgreSQL/MongoDB/Redis required');
  console.log('⚙️ Simulation engine tick frequency: ' + transitDelay + 'ms');
  console.log('=======================================================');
  setInterval(() => runSimulationTick(1), transitDelay);
});

module.exports = { app, server };
