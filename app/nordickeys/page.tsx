import { Release, releaseMetadata } from "./release";

export const metadata = releaseMetadata("en");

export default function Page() {
  return <Release lang="en" />;
}
