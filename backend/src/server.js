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
      cors: { origin: env.corsOrigin, credentials: true },
    });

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
