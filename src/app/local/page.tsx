import { LocalRoom } from "./LocalRoom";

export const metadata = { title: "Play nearby", description: "Play with friends on the same Wi-Fi or hotspot, no internet needed.", alternates: { canonical: "/local" } };

export default function Page() {
  return <LocalRoom />;
}
