import { migrate } from "../src/lib/migrate";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env and fill it in.");
  process.exit(1);
}
migrate(url)
  .then((applied) => console.log(applied.length ? `Done: ${applied.length} migration(s) applied.` : "Database already up to date."))
  .catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
