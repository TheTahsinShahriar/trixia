import { ProfileClient } from "./ProfileClient";

export const metadata = { title: "Profile", robots: { index: false } };

export default function Page() {
  return <ProfileClient />;
}
