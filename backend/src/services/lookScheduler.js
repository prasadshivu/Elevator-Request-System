/**
 * LOOK Algorithm Elevator Dispatcher
 * Computes the next target floor and direction of travel based on current elevator state
 * and queued requests.
 */

function calculateLookTarget(currentFloor, currentDirection, pendingRequests) {
  if (!pendingRequests || pendingRequests.length === 0) {
    return { targetFloor: null, direction: 'IDLE' };
  }

  const requestedFloors = [...new Set(pendingRequests.map(r => r.pickup_floor))];

  // If there's a request right on the current floor
  if (requestedFloors.includes(currentFloor)) {
    return { targetFloor: currentFloor, direction: currentDirection === 'IDLE' ? 'UP' : currentDirection };
  }

  const floorsAbove = requestedFloors.filter(f => f > currentFloor).sort((a, b) => a - b);
  const floorsBelow = requestedFloors.filter(f => f < currentFloor).sort((a, b) => b - a);

  if (currentDirection === 'UP') {
    if (floorsAbove.length > 0) {
      return { targetFloor: floorsAbove[0], direction: 'UP' };
    } else if (floorsBelow.length > 0) {
      return { targetFloor: floorsBelow[0], direction: 'DOWN' };
    }
  } else if (currentDirection === 'DOWN') {
    if (floorsBelow.length > 0) {
      return { targetFloor: floorsBelow[0], direction: 'DOWN' };
    } else if (floorsAbove.length > 0) {
      return { targetFloor: floorsAbove[0], direction: 'UP' };
    }
  }

  // If IDLE or neutral, pick the closest floor
  const closestFloor = requestedFloors.reduce((prev, curr) => {
    return Math.abs(curr - currentFloor) < Math.abs(prev - currentFloor) ? curr : prev;
  }, requestedFloors[0]);

  if (closestFloor > currentFloor) {
    return { targetFloor: closestFloor, direction: 'UP' };
  } else if (closestFloor < currentFloor) {
    return { targetFloor: closestFloor, direction: 'DOWN' };
  } else {
    return { targetFloor: currentFloor, direction: 'IDLE' };
  }
}

module.exports = {
  calculateLookTarget,
};
