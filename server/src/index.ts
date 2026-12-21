import { app } from './app.js';
import { closeDatabase } from './database.js';

const port = Number(process.env.PORT ?? 3000);


const server = app.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

let shuttingDown = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    server.close(() => {
      void closeDatabase().catch(() => console.error('N�o foi poss�vel encerrar a conexao com o PostgreSQL.')).finally(() => process.exit());
    });
  });
}
