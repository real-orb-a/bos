# SLC Operator Guide

This guide covers a typical match broadcast on macOS or Windows: starting SLC, connecting OBS, adding the match graphics, and opening the judge remote on a phone or tablet. SLC serves graphics and the remote over your local network. Keep the production computer and other devices on the same trusted Wi-Fi or wired LAN.

## 1. Start SLC and connect OBS

1. Install and open OBS Studio on the production computer.
2. In OBS, open **Tools → WebSocket Server Settings**, enable the WebSocket server, and set a password. Note the port (usually `4455`) and password.
3. Start SLC:
   - **Windows:** Open the SLC application if installed. From a source checkout, install Node.js 22.12.0 or newer, open PowerShell in the project folder, run `npm ci` once, then run `npm start`.
   - **macOS:** Open the SLC application if installed. From a source checkout, install Node.js 22.12.0 or newer, run `npm ci` once and `npm start` from Terminal in the project folder.
4. In SLC **Settings → OBS WebSocket**, enter the OBS host, port, and password. If OBS is on the same computer, use `localhost`. Confirm SLC shows OBS as connected.
5. In OBS, create a match scene for the broadcast and add your camera/video sources.

If SLC cannot connect to OBS, check that OBS WebSocket is enabled and that the host, port, and password match. This connection is separate from the graphics Browser Sources below.

On Windows, if Windows Defender Firewall asks whether to allow SLC or Node.js, allow it on **Private networks** when you need other devices on your trusted local network to reach the graphics server. Do not allow public-network access for a broadcast setup. If the prompt was dismissed, open **Windows Security → Firewall & network protection → Allow an app through firewall** and enable SLC/Node.js for private networks. Keep the firewall on.

## 2. Find the production computer's local IP address

Use the production computer's IP address when OBS or a judge's phone is on another device. Do not use the phone's IP address in the graphics URL; the phone connects to the computer running SLC.

### On macOS

1. Open **Apple menu → System Settings → Wi-Fi**.
2. Click **Details…** next to the connected Wi-Fi network.
3. Find **IP address**. It will usually look like `192.168.1.25` or `10.0.0.25`.
4. If the Mac uses Ethernet, open **System Settings → Network → Ethernet** and find its IP address there.

You can also open Terminal and run `ipconfig getifaddr en0` for the Wi-Fi address on many Macs. The address shown in System Settings is the better choice if that command returns nothing.

### On Windows 10 or 11

1. Connect the production PC to the broadcast Wi-Fi or wired network.
2. Open **Start**, type `cmd`, and open **Command Prompt** (or open PowerShell).
3. Run `ipconfig`.
4. Find the active **Wireless LAN adapter Wi-Fi** section or **Ethernet adapter** section. Use its **IPv4 Address**, usually something like `192.168.1.25` or `10.0.0.25`. Ignore disconnected adapters and addresses beginning with `169.254`.

The SLC **Browser Remote** panel also displays network addresses while its server is running. Use the address for the network shared by your OBS computer and judge devices.

## 3. Add the required match Browser Sources in OBS

In OBS, select the match scene. Add each source using **Sources → + → Browser**. Give it a clear name, paste its URL, and set **Width** and **Height** to your canvas size (usually `1920 × 1080`). If OBS is running on the same computer as SLC, `localhost` works. If OBS is on another computer, replace `localhost` with the production computer's local IP address.

| Add to the match scene | URL |
| --- | --- |
| Scorebug | `http://localhost:8088/graphics/score/` |
| Center scorebug | `http://localhost:8088/graphics/screen-center-scorebug/` |
| Lower third message | `http://localhost:8088/graphics/lower-third/` |
| Top message | `http://localhost:8088/graphics/top-message/` |
| Substitutions | `http://localhost:8088/graphics/substitutions/` |

Example for a production computer whose local IP is `192.168.1.25`:

```text
http://192.168.1.25:8088/graphics/score/
```

Use the same host and port for the other four paths. Keep graphics above the camera and video sources in OBS's source list. The browser pages have transparent backgrounds, so they can overlay the video. The scorebug adapts to the active sport; separate basketball and volleyball score sources are not needed.

For each Browser Source, use **Refresh browser when scene becomes active** if available. You can leave **Shutdown source when not visible** off so overlays stay connected and receive updates. If the source appears blank, right-click it in OBS and choose **Refresh**.

## 4. Optional replay-mode Browser Sources

These are usually unnecessary for a standard match scene. Add them only if your production uses the related replay features, typically in a replay scene or the scenes where those effects should appear.

| Optional source | URL |
| --- | --- |
| Replay overlay | `http://localhost:8088/graphics/replay/` |
| Transitions | `http://localhost:8088/graphics/transitions/` |
| Goal celebration | `http://localhost:8088/graphics/goal/` |

Replace `localhost` with the production computer's local IP if OBS is on a different device. Replay capture also needs its OBS replay settings and Source Record configuration; adding these graphics alone does not record or play a clip.

## 5. Start a match and check the graphics

1. In SLC, choose the sport or event and create the session. Enter the teams and match details.
2. Confirm the scorebug and center scorebug show the right teams and score. Keep both enabled in OBS if the broadcast uses both placements; hide one in OBS if only one position is wanted.
3. Change a score or clock in SLC and confirm the Browser Sources update.
4. Put a test message on air, then hide it. Check that the lower third and top message are in the intended positions.
5. If the match uses substitutions, send a test substitution and verify the substitution source appears and hides as expected.
6. Before going live, remove test messages and reset the score and clock as needed.

## 6. Open the judge remote on a phone or tablet

The remote is a browser page sized for phones and tablets, including iPhone/iPad and Android devices. The phone or tablet is a controller; OBS Browser Sources are added on the computer running OBS. On the phone or tablet:

1. Connect to the same Wi-Fi network as the production computer.
2. Find the production computer's IP using the macOS or Windows steps above, or copy a network URL from SLC's **Browser Remote** panel.
3. Open a current browser (Safari on iPhone/iPad or Chrome on Android) and go to `http://<COMPUTER-IP>:8088/remote/`. For example, `http://192.168.1.25:8088/remote/`.
4. Enter the remote password shown in SLC's **Browser Remote** panel. Password protection is enabled by default.

To see the iPhone or iPad's own IP in iOS, open **Settings → Wi-Fi**, then tap the **ⓘ** next to the connected network and look under **IPV4 ADDRESS**. That is the phone's address; use the production computer's address in the remote URL.

If the page does not load, confirm SLC is open, both devices are on the same network, and the production computer's firewall allows SLC's graphics server on port `8088`. Some school or guest Wi-Fi networks block connections between devices; use a production network that allows local device-to-device traffic. Do not expose the graphics server directly to the public internet. The no-password option allows anyone who can reach the remote to control the match.

## Source checklist

**Standard match scene:** Scorebug, Center scorebug, Lower third message, Top message, Substitutions.

**Optional replay setup:** Replay overlay, Transitions, Goal celebration.

Separate Basketball and Volleyball overlay pages may exist in older builds, but they are not part of the recommended source setup. The standard scorebug supports sport-specific presentation automatically.
