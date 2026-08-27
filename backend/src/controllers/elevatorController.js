const { getElevatorFullState, resetElevator } = require('../services/elevatorEngine');

const getStatus = async (req, res) => {
  try {
    const state = await getElevatorFullState(parseInt(req.query.elevatorId || '1'));
    if (!state) return res.status(404).json({ success: false, error: 'Elevator not found' });
    return res.status(200).json({ success: true, state });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

const handleReset = async (req, res) => {
  try {
    const state = await resetElevator(parseInt(req.body.elevatorId || '1'));
    return res.status(200).json({
      success: true, message: 'Elevator reset to Floor 0 and requests queue cleared.', state
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};
module.exports = { getStatus, handleReset };
