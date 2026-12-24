import { app } from './app.js';
import { closeDatabase } from './database.js';
import { errorDetails, logger } from './logger.js';

const port = Number(process.env.PORT ?? 3000);

const server = app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(async () => {
      try {
        await closeDatabase();
      } catch (error) {
        logger.error('Não foi possível encerrar a conexão com o PostgreSQL.', {
          error: errorDetails(error),
        });
        process.exitCode = 1;
      } finally {
        logger.end();
      }
    });
  });
}
