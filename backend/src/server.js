const http = require('http');
const { Server } = require('socket.io');
const env = require('./config/env');
const app = require('./app');
const { sequelize } = require('./models');
const { setupSockets } = require('./sockets');
const { startBackgroundJobs } = require('./jobs/scheduler');

async function bootstrap() {
  try {
    await sequelize.authenticate();
    console.log('MySQL connected.');

    const server = http.createServer(app);
    const io = new Server(server, {
      cors: {
        origin: (origin, callback) => {
          if (!origin) return callback(null, true);
          if (origin === env.corsOrigin) return callback(null, true);
          if (env.nodeEnv !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            return callback(null, true);
          }
          return callback(new Error('Not allowed by CORS'));
        },
        credentials: true,
      },
    });

    if (process.env.REDIS_URL) {
      try {
        const { createClient } = require('redis');
        const { createAdapter } = require('@socket.io/redis-adapter');
        const pubClient = createClient({ url: process.env.REDIS_URL });
        const subClient = pubClient.duplicate();
        await Promise.all([pubClient.connect(), subClient.connect()]);
        io.adapter(createAdapter(pubClient, subClient));
        console.log('Socket.IO Redis Adapter connected.');
      } catch (redisErr) {
        console.warn('Socket.IO Redis Adapter skipped (fallback in-memory):', redisErr.message);
      }
    }

    app.set('io', io);
    setupSockets(io);
    startBackgroundJobs(io);

    server.listen(env.port, () => {
      console.log(`CPNS Tryout Backend running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

bootstrap();
