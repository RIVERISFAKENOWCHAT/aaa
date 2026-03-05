# Realtime Voice Changer (Web)

A no-install voice changer that runs in the browser and works on desktop and Android phones.

## Features

- Real-time microphone passthrough
- Multiple voice styles: normal, robot, deep, chipmunk, telephone, echo
- Live effect intensity control
- Runs fully in-browser (no model download, no app install)

## Run

Because browsers block `getUserMedia` on `file://`, serve this directory over HTTP:

```bash
python3 -m http.server 8080
```

Open:

- Desktop: `http://localhost:8080`
- Android (same Wi-Fi): `http://<your-computer-lan-ip>:8080`

Then tap **Start**, allow microphone permissions, and choose a voice filter.
