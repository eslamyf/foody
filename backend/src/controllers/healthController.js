const mongoose = require('mongoose');
const os = require('os');

/**
 * Health check controller monitoring database and resource statuses
 * @route GET /api/health
 */
exports.getHealth = async (req, res, next) => {
  try {
    const dbState = mongoose.connection.readyState;
    let dbStatus = 'disconnected';
    
    switch (dbState) {
      case 0: dbStatus = 'disconnected'; break;
      case 1: dbStatus = 'connected'; break;
      case 2: dbStatus = 'connecting'; break;
      case 3: dbStatus = 'disconnecting'; break;
    }

    const freeMem = os.freemem();
    const totalMem = os.totalmem();
    const memUsagePercentage = ((totalMem - freeMem) / totalMem) * 100;

    const status = (dbState === 1 && memUsagePercentage < 95) ? 'healthy' : 'degraded';

    res.status(status === 'healthy' ? 200 : 503).json({
      status,
      timestamp: new Date(),
      uptime: process.uptime(),
      services: {
        database: {
          status: dbStatus,
          readyState: dbState
        },
        system: {
          freeMemoryBytes: freeMem,
          totalMemoryBytes: totalMem,
          memoryUsagePercent: Math.round(memUsagePercentage * 100) / 100
        }
      }
    });
  } catch (err) {
    next(err);
  }
};
