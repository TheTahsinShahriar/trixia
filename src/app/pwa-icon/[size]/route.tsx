import { ImageResponse } from "next/og";
import { AppIcon } from "@/lib/appIcon";

export const generateStaticParams = () => [{ size: "192" }, { size: "512" }, { size: "maskable-512" }];

export async function GET(_req: Request, ctx: RouteContext<"/pwa-icon/[size]">) {
  const { size } = await ctx.params;
  const maskable = size.startsWith("maskable");
  const px = Number(size.replace("maskable-", "")) || 512;
  return new ImageResponse(<AppIcon size={px} padded={maskable} />, { width: px, height: px });
}
