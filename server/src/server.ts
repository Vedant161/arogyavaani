import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.PORT, () => {
  console.log(`[ArogyaVaani Server] Listening on http://localhost:${env.PORT}`);
});
