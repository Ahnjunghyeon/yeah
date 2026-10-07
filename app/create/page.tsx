import CreateChallenge from "./create-challenge";

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  return <CreateChallenge initialType={type === "drawing" ? "drawing" : "word"} />;
}
