AN YEN - MUSIC LIBRARY

1. Copy your licensed MP3 files into this folder (music/).
2. Optional: put cover images in music/covers/.
3. Open playlist.json and add one object per song, following this example:

{
  "tracks": [
    {
      "title": "Morning Light",
      "artist": "Artist Name",
      "category": "ambient",
      "src": "music/morning-light.mp3",
      "cover": "music/covers/morning-light.jpg"
    }
  ]
}

Supported categories used by the player: ambient, piano, jazz.
The src and cover paths are relative to the website root (the folder containing index.html).
Use forward slashes in paths. Filenames should avoid special characters where possible.

IMPORTANT: Because browsers block some local file requests, run the website through
a local web server (for example VS Code Live Server) or upload it to a web host.
Do not open index.html directly with file:// when testing the playlist.json loader.
