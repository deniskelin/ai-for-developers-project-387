import { createApp } from "./app";
import { createDb } from "./db";

const port = Number(process.env.PORT ?? 3000);
const db = createDb();
const app = createApp(db);

app.listen(port, () => {
  console.log(`Call calendar API listening on http://localhost:${port}`);
});
