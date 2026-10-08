import CreateChallenge from "./create-challenge";
import { currentUser, displayName } from "@/lib/current-user";

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const [{ type }, user] = await Promise.all([searchParams, currentUser()]);
  return <CreateChallenge initialType={type === "drawing" ? "drawing" : "word"} defaultCreator={user ? displayName(user).slice(0, 24) : ""} />;
}
