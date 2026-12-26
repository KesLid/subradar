import { config } from './config.js';
import { closeDatabase, initDatabase } from './db/database.js';
import { seedDemoWorkspaceIfEmpty } from './db/seed.js';
import { createApp } from './app.js';

initDatabase();
seedDemoWorkspaceIfEmpty();

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`SubRadar API running securely on http://localhost:${config.port} (${config.nodeEnv})`);
});

function shutdown(signal: string) {
  console.log(`Received ${signal}, shutting down SubRadar API cleanly...`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
