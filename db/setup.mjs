import { readFile } from "node:fs/promises";
import postgres from "postgres";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL 환경변수를 먼저 설정해 주세요.");

const sql = postgres(connectionString, { max: 1, connect_timeout: 10, prepare: false });
try {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").map((part) => part.trim()).filter(Boolean)) {
    await sql.unsafe(statement);
  }
  console.log("Neon 데이터베이스 테이블과 인덱스를 준비했습니다.");
} finally {
  await sql.end();
}
