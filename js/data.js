// 4Th Music Catalog — Hybrid Local Audio + Live iTunes/Apple Music Preview Sync
//
// Nasıl yeni şarkı eklersin?
// 1) Kendi MP3/WAV dosyan varsa: `src` ve `cover` alanlarını doldur (tam şarkı çalar).
// 2) Yeni çıkan bir şarkıyı Spotify/Apple Music'ten otomatik çekmek istersen:
//    `src` alanını boş bırakıp `itunesQuery: "4Th Şarkı Adı"` yazman yeterli;
//    tarayıcı API anahtarı istemeden 600x600 kapak, süre ve 30 sn önizlemeyi otomatik çeker.

export const ARTIST_SPOTIFY_URL =
  "https://open.spotify.com/artist/75oJKpP7nNrboNgYrXHqM1";

export const TRACKS = [
  {
    id: "4am-demo",
    title: "4AM (Demo)",
    shortLabel: "4AM",
    meta: "DEMO · 4TH STUDIO",
    duration: "1:01",
    src: "assets/audio/4am.mp3",
    cover: "assets/images/4AM.webp",
    labelBg: "#161619",
    labelText: "#e6dfd3",
    spotifyUrl: ARTIST_SPOTIFY_URL,
  },
  {
    id: "drunk-at-4am",
    title: "Drunk at 4AM",
    shortLabel: "DRUNK AT 4AM",
    meta: "SINGLE · 4TH STUDIO",
    duration: "2:40",
    src: "assets/audio/drunkAt4am.wav",
    cover: "assets/images/DrunkAt4AM.webp",
    labelBg: "#dcd6ca",
    labelText: "#151518",
    spotifyUrl: ARTIST_SPOTIFY_URL,
  },
];

// Optional: Automatically enrich tracks that set `itunesQuery` (cover, duration, 30s preview)
// Works directly from the browser via Apple's public CORS-enabled iTunes Search API.
function formatMillis(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "0:30";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export async function syncExternalTracks(tracks) {
  const enriched = await Promise.all(
    tracks.map(async (track) => {
      // If track already has local audio & cover and no explicit iTunes sync query, keep as-is
      if (!track.itunesQuery) return track;
      if (track.src && track.cover) return track;

      try {
        const q = encodeURIComponent(track.itunesQuery);
        const res = await fetch(
          `https://itunes.apple.com/search?term=${q}&entity=song&limit=3`
        );
        if (!res.ok) return track;
        const json = await res.json();
        const match = Array.isArray(json.results) ? json.results[0] : null;
        if (!match) return track;

        const hiResCover = match.artworkUrl100
          ? match.artworkUrl100.replace("100x100bb", "600x600bb")
          : track.cover;

        return {
          ...track,
          cover: track.cover || hiResCover,
          src: track.src || match.previewUrl || "",
          duration:
            track.duration ||
            (match.trackTimeMillis ? formatMillis(match.trackTimeMillis) : "0:30"),
          isPreview: !track.src && Boolean(match.previewUrl),
        };
      } catch (err) {
        console.warn("iTunes metadata sync skipped for:", track.title, err);
        return track;
      }
    })
  );

  return enriched;
}

window.TRACKS = TRACKS;
