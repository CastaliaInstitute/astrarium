#!/usr/bin/env python3
"""Astrarium spatial audio bridge.

Bridges the browser simulator to the Astrarium spatial audio receiver on a
Raspberry Pi 4. Receives interleaved float32 PCM on a local WebSocket and
streams raw 7.1 surround (8 channels, 48 kHz, 16-bit) over RTP/UDP, which the
Pi decodes and plays out of its HDMI port.

    browser (star-exploration?spatial=1) --> ws://127.0.0.1:8907 --> this bridge
        --> RTP/UDP host:5004 --> Pi receiver (pi-receiver-install.sh) --> HDMI

Channel order is the standard 7.1 layout: FL FR FC LFE SL SR BL BR.

Usage
    python3 scripts/astrarium_audio/bridge.py                 # bridge only
    python3 scripts/astrarium_audio/bridge.py --tone          # channel test tone
    python3 scripts/astrarium_audio/bridge.py --tone --bridge # both at once
    python3 scripts/astrarium_audio/bridge.py --host 192.168.1.70
"""

import argparse
import base64
import hashlib
import math
import os
import socket
import struct
import sys
import threading
import time

SAMPLE_RATE = 48000
CHANNELS = 8
SAMPLES_PER_PACKET = 240  # 5 ms
PAYLOAD_BYTES = SAMPLES_PER_PACKET * CHANNELS * 2
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"


def rtp_packets(pcm_s16be, seq, ts, ssrc):
    """Yield RTP datagrams carrying interleaved signed 16-bit big-endian PCM."""
    view = memoryview(pcm_s16be)
    step = PAYLOAD_BYTES
    for off in range(0, len(view) - step + 1, step):
        first = b"\x80"                      # version 2, no marker
        second = 96                          # dynamic payload type
        header = struct.pack(
            "!BBHII", first[0], second, seq, ts, ssrc
        )
        # first byte is just 0x80; rebuild cleanly
        header = struct.pack("!BBHII", 0x80, second, seq, ts, ssrc)
        yield header + view[off:off + step]
        seq = (seq + 1) & 0xFFFF
        ts = (ts + SAMPLES_PER_PACKET) & 0xFFFFFFFF
    return seq, ts


class RtpSender:
    def __init__(self, host, port):
        self.addr = (host, port)  # resolved per send, survives host downtime
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.seq = 0
        self.ts = 0
        self.ssrc = int.from_bytes(os.urandom(4), "big")

    def send(self, pcm_s16be):
        gen = rtp_packets(pcm_s16be, self.seq, self.ts, self.ssrc)
        for pkt in gen:
            self.sock.sendto(pkt, self.addr)
        # advance counters by however many packets were sent
        sent = (len(pcm_s16be)) // PAYLOAD_BYTES
        self.seq = (self.seq + sent) & 0xFFFF
        self.ts = (self.ts + sent * SAMPLES_PER_PACKET) & 0xFFFFFFFF

    def send_frame(self, floats):
        """floats: iterable of 8*n interleaved float samples, range -1..1."""
        out = bytearray(len(floats) * 2)
        i = 0
        for v in floats:
            s = int(v * 32767)
            if s > 32767:
                s = 32767
            elif s < -32767:
                s = -32767
            out[i] = s >> 8 & 0xFF
            out[i + 1] = s & 0xFF
            i += 2
        self.send(bytes(out))


def tone_loop(sender, running):
    """Static tone per channel so each speaker can be identified on the AVR."""
    freqs = [261.63, 329.63, 392.00, 55.0, 493.88, 523.25, 587.33, 659.26]
    # precompute one second of audio as int16 bytes
    one_sec = bytearray()
    for s in range(SAMPLE_RATE):
        for ch in range(CHANNELS):
            env = min(1.0, (s % (SAMPLE_RATE // 2)) / (SAMPLE_RATE // 8))
            v = 0.25 * env * math.sin(2 * math.pi * freqs[ch] * s / SAMPLE_RATE)
            q = int(v * 32767)
            one_sec += struct.pack(">h", q)
    chunks = [one_sec[i:i + PAYLOAD_BYTES]
              for i in range(0, len(one_sec) - PAYLOAD_BYTES + 1, PAYLOAD_BYTES)]
    print(f"tone -> {sender.addr[0]}:{sender.addr[1]} "
          "(FL 262 · FR 330 · FC 392 · LFE 55 · SL 494 · SR 523 · BL 587 · BR 659 Hz)")
    while running[0]:
        for c in chunks:
            sender.send(c)
        time.sleep(0)


def ws_send(sock, payload):
    mask = os.urandom(4)
    header = bytearray()
    header.append(0x82)  # binary, FIN
    n = len(payload)
    if n < 126:
        header.append(0x80 | n)
    elif n < 65536:
        header.append(0x80 | 126)
        header += struct.pack("!H", n)
    else:
        header.append(0x80 | 127)
        header += struct.pack("!Q", n)
    masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
    sock.sendall(bytes(header) + mask + masked)


def handle_ws(conn, sender, running):
    data = conn.recv(4096)
    key = None
    for line in data.split(b"\r\n"):
        if line.lower().startswith(b"sec-websocket-key:"):
            key = line.split(b":", 1)[1].strip()
    if key is None:
        conn.close()
        return
    accept = base64.b64encode(
        hashlib.sha1(key + WS_GUID.encode()).digest()).decode()
    conn.sendall(
        b"HTTP/1.1 101 Switching Protocols\r\n"
        b"Upgrade: websocket\r\nConnection: Upgrade\r\n"
        b"Sec-WebSocket-Accept: " + accept.encode() + b"\r\n\r\n")
    print("bridge client connected")
    pending = bytearray()
    active = [False]
    threading.Thread(target=keepalive, args=(sender, active, running),
                     daemon=True).start()
    while running[0]:
        head = conn.recv(2)
        if not head:
            break
        opcode = head[0] & 0x0F
        ln = head[1] & 0x7F
        if ln == 126:
            ln = struct.unpack("!H", conn.recv(2))[0]
        elif ln == 127:
            ln = struct.unpack("!Q", conn.recv(8))[0]
        mask = conn.recv(4)
        payload = bytearray(conn.recv(ln)) if ln else bytearray()
        while len(payload) < ln:
            chunk = conn.recv(ln - len(payload))
            if not chunk:
                break
            payload += chunk
        for i in range(len(payload)):
            payload[i] ^= mask[i % 4]
        if opcode == 8:
            break
        if opcode == 9:
            ws_send(conn, payload)
            continue
        if opcode != 2:
            continue
        pending += payload
        usable = len(pending) - len(pending) % (CHANNELS * 4)
        if usable == 0:
            continue
        import array
        f = array.array("f")
        f.frombytes(bytes(pending[:usable]))
        del pending[:usable]
        active[0] = True
        try:
            sender.send_frame(f)
        except OSError as e:
            print(f"udp send failed: {e}")
            break
    active[0] = False
    conn.close()
    print("bridge client disconnected")


def keepalive(sender, active, running):
    """Send silence while the stream is live so the HDMI link never idles."""
    silence = bytes(PAYLOAD_BYTES)
    while running[0]:
        if active[0]:
            try:
                sender.send(silence)
            except OSError:
                pass
        time.sleep(SAMPLES_PER_PACKET / SAMPLE_RATE)


def serve(listen, sender, running):
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(listen)
    srv.listen(1)
    print(f"bridge listening on ws://{listen[0]}:{listen[1]} "
          f"-> rtp://{sender.addr[0]}:{sender.addr[1]}")
    while running[0]:
        conn, _ = srv.accept()
        handle_ws(conn, sender, running)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--host", default="pi4.local",
                    help="receiver host (default pi4.local)")
    ap.add_argument("--port", type=int, default=5004, help="RTP port")
    ap.add_argument("--listen", default="127.0.0.1:8907",
                    help="WebSocket listen address")
    ap.add_argument("--tone", action="store_true",
                    help="send a per-channel test tone")
    ap.add_argument("--bridge", action="store_true", default=True,
                    help="run the WebSocket bridge (default)")
    args = ap.parse_args()
    host, _, lport = args.listen.rpartition(":")
    listen = (host or "127.0.0.1", int(lport or 8907))
    sender = RtpSender(args.host, args.port)
    running = [True]
    threads = []
    if args.tone:
        threads.append(threading.Thread(target=tone_loop,
                                        args=(sender, running), daemon=True))
    threads.append(threading.Thread(target=serve, args=(listen, sender, running),
                                    daemon=True))
    for t in threads:
        t.start()
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        running[0] = False
        print("bye")


if __name__ == "__main__":
    main()
