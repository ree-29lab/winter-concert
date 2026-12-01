#!/usr/bin/env python3
"""Local web server for the concert site. Standard library only.

Run:  python3 server.py   (or double-click the launcher in this folder)
"""

import os
import re
import socket
import sys
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
START_PORT = 8899
MAX_TRIES = 12


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass  # keep the console readable


def site_title():
    try:
        with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fh:
            m = re.search(r"<title[^>]*>([^<]*)</title>", fh.read(), re.I)
        if m and m.group(1).strip():
            return m.group(1).strip()
    except OSError:
        pass
    return os.path.basename(ROOT)


def lan_url(port):
    """同一 Wi-Fi 下手机能用的地址；只做展示，拿不到就不显示。"""
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        probe.connect(("8.8.8.8", 80))   # 不真的发包，只为让系统选出网卡
        address = probe.getsockname()[0]
        probe.close()
    except OSError:
        return None
    if address.startswith("127."):
        return None
    return "http://%s:%d/" % (address, port)


def free_port(start):
    for port in range(start, start + MAX_TRIES):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            try:
                probe.bind(("0.0.0.0", port))
                return port
            except OSError:
                continue
    print("No free port found between %d and %d." % (start, start + MAX_TRIES))
    sys.exit(1)


def main():
    port = free_port(START_PORT)
    url = "http://127.0.0.1:%d/" % port
    handler = partial(Handler, directory=ROOT)
    httpd = ThreadingHTTPServer(("0.0.0.0", port), handler)

    print("")
    print("  " + site_title())
    print("  Running at:  " + url)
    lan = lan_url(port)
    if lan:
        print("  Phone (same Wi-Fi): " + lan)
    print("  Serving:     " + ROOT)
    print("")
    print("  Keep this window open while the site is in use.")
    print("  Press Ctrl+C to stop the server.")
    print("")

    threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n  Server stopped.")
        httpd.server_close()


if __name__ == "__main__":
    main()
