import { config } from './config.js';
import { initDatabase } from './db/database.js';
import { seedDemoWorkspaceIfEmpty } from './db/seed.js';
import { createApp } from './app.js';

initDatabase();
seedDemoWorkspaceIfEmpty();

const app = createApp();

app.listen(config.port, () => {
  console.log(`SubRadar API running securely on http://localhost:${config.port} (${config.nodeEnv})`);
});
