import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Return a simple text file as placeholder download
  // In production, replace with actual file content / S3 signed URL redirect
  const content = `anomea.vip — Ближе к кругу\n\nДобро пожаловать, ${session.username}.\n\nСпасибо, что вы в окружении круга.\n\n— Команда anomea.vip`;
  
  return new NextResponse(content, {
    status: 200,
    headers: {
      "Content-Type": "text/plain",
      "Content-Disposition": `attachment; filename="anomea-welcome.txt"`,
    },
  });
}
