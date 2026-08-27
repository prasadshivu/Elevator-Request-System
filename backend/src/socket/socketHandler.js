const { getElevatorFullState } = require('../services/elevatorEngine');

const initSocketIO = (io) => {
  io.on('connection', async (socket) => {
    console.log(`[Socket.IO] New client connected: ${socket.id}`);

    // Send initial elevator state immediately upon connection
    try {
      const state = await getElevatorFullState(1);
      if (state) {
        socket.emit('elevator:state_update', state);
      }
    } catch (err) {
      console.warn('[Socket.IO Init Warning]:', err.message);
    }

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });
};

module.exports = initSocketIO;
