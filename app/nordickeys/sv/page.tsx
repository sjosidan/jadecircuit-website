import { Release, releaseMetadata } from "../release";

export const metadata = releaseMetadata("sv");

export default function Page() {
  return <Release lang="sv" />;
}
