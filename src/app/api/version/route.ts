// The build this deployment is running. Open tabs compare it with the build they loaded to offer an update.
export function GET() {
  return Response.json({ v: process.env.NEXT_PUBLIC_BUILD });
}
