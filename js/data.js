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
  {
    id: "one-more",
    title: "One More",
    shortLabel: "ONE MORE",
    meta: "ALBUM · 4TH STUDIO",
    duration: "13:54",
    cover: "assets/images/One%20More.jpeg",
    labelBg: "#1b1024",
    labelText: "#f2a7df",
    spotifyUrl: ARTIST_SPOTIFY_URL,
    tracks: [
      {
        id: "one-more-kill-the-light",
        number: "01",
        side: "A",
        title: "Kill the Light",
        duration: "5:00",
        src: "assets/audio/Kill%20The%20Light.mpeg",
      },
      {
        id: "one-more-open-strings",
        number: "02",
        side: "A",
        title: "Open Strings",
        duration: "4:33",
        src: "assets/audio/OpenStrings.mpeg",
      },
      {
        id: "one-more-desperate-character",
        number: "03",
        side: "B",
        title: "Desperate Character",
        duration: "3:38",
        src: "assets/audio/Desperate%20Character.mpeg",
      },
      {
        id: "one-more-4th-preview",
        number: "04",
        side: "B",
        title: "4Th (Preview)",
        duration: "0:43",
        src: "assets/audio/4Th(Preview).mpeg",
      },
    ],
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
