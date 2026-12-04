import { seedDatabase } from "../src/lib/db/seed";

async function main() {
  const result = await seedDatabase();
  if (result.seeded) {
    console.log("Seeded Head + 3 distributors and sample products.");
    console.log("Logins: head/Head@123, dist1|dist2|dist3/Dist@123");
  } else {
    console.log("Users already exist — seed skipped.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
