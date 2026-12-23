import { Release, releaseMetadata } from "../release";

export const metadata = releaseMetadata("zh");

export default function Page() {
  return <Release lang="zh" />;
}
