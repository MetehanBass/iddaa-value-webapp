import { NextResponse } from "next/server";
import { LEAGUES } from "@/lib/config";
import { fetchLeagueMatches, fetchPlayerProps } from "@/lib/scraper";
import { parseMatches, parsePlayerProps } from "@/lib/parser";
import { filterAndEnrich } from "@/lib/filter";
import { isRateLimited, getClientIp } from "@/lib/rate-limit";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ rid: string }> },
) {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const { rid } = await params;
  const url = new URL(req.url);
  const matchName = url.searchParams.get("name") || "";
  const leagueSlug = url.searchParams.get("league") || "";
  const league = LEAGUES.find(l => l.slug === leagueSlug);
  if (!league) {
    return NextResponse.json({ error: "League not found" }, { status: 404 });
  }

  try {
    // Maç adresi istemciden alınmaz, lig sayfasından çözülür
    const leagueHtml = await fetchLeagueMatches(league.slug, league.leagueId);
    const match = parseMatches(leagueHtml, league.name).find(m => m.rid === rid);
    if (!match) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    const html = await fetchPlayerProps(rid, match.url);
    const rawProps = parsePlayerProps(html);
    const result = filterAndEnrich(rawProps, matchName);
    return NextResponse.json(result);
  } catch (e) {
    console.error(`Failed to fetch props for ${rid}:`, e);
    return NextResponse.json({ error: "Failed to fetch props" }, { status: 500 });
  }
}
