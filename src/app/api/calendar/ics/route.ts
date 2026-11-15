import { NextResponse } from "next/server";
import { generateICSContent } from "@/data/examSchedule";

export async function GET() {
  const icsData = generateICSContent();

  return new NextResponse(icsData, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="semester-exam-datesheet.ics"',
      "Cache-Control": "public, max-age=3600"
    }
  });
}
