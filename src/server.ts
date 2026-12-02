import app from "./app";
import config from "./config/env";
import { initDB, pool } from "./config/db";

const main = async () => {
  try {
    const result = await pool.query("SELECT NOW()");

    console.log("Database connected!");
    console.log("Database time:", result.rows[0].now);

    await initDB();

    app.listen(config.port, () => {
      console.log(`EventHive running on port ${config.port}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
};

if (!process.env.VERCEL) {
  main();
}

export default app;
