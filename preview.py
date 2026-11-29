from argparse import ArgumentParser
import errno
from http.client import HTTPConnection
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
from threading import Thread
from urllib.parse import unquote, urlsplit
import webbrowser

root = Path(__file__).resolve().parent


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(root), **kwargs)

    def send_head(self):
        url_path = unquote(urlsplit(self.path).path)
        path = Path(self.translate_path(self.path)).resolve()
        if any(part.startswith('.') for part in url_path.split('/')) or not path.is_relative_to(root):
            self.send_error(404)
            return None
        if path.is_dir() and path != root:
            self.send_error(404)
            return None
        self.remaining = None
        request_range = self.headers.get('Range')
        if not request_range or not path.is_file():
            return super().send_head()
        size = path.stat().st_size
        pattern = re.fullmatch(r'bytes=(\d*)-(\d*)', request_range)
        if pattern:
            first, last = pattern.groups()
            if first or last:
                start = int(first) if first else max(0, size - int(last))
                end = min(size - 1, int(last)) if first and last else size - 1
                if 0 <= start <= end:
                    stream = path.open('rb')
                    stream.seek(start)
                    self.remaining = end - start + 1
                    self.send_response(206)
                    self.send_header('Content-Type', self.guess_type(str(path)))
                    self.send_header('Content-Length', str(self.remaining))
                    self.send_header('Accept-Ranges', 'bytes')
                    self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
                    self.end_headers()
                    return stream
        self.send_response(416)
        self.send_header('Content-Range', f'bytes */{size}')
        self.end_headers()
        return None

    def copyfile(self, source, output):
        remaining = self.remaining
        if remaining is None:
            return super().copyfile(source, output)
        while remaining:
            data = source.read(min(remaining, 65536))
            if not data:
                return
            output.write(data)
            remaining -= len(data)

class PreviewServer(ThreadingHTTPServer):
    allow_reuse_address = False


def check_preview(port):
    connection = HTTPConnection('127.0.0.1', port, timeout=3)
    try:
        connection.request('GET', '/')
        response = connection.getresponse()
        if response.status != 200 or b'id="title"' not in response.read():
            raise OSError('The preview did not return the DeSMo homepage.')
        connection.request('GET', '/static/desmo/coffee.mp4', headers={'Range': 'bytes=0-99'})
        response = connection.getresponse()
        if response.status != 206 or len(response.read()) != 100:
            raise OSError('The preview did not return the expected video byte range.')
    finally:
        connection.close()


def main():
    parser = ArgumentParser(description='Preview the DeSMo project page on this computer.')
    parser.add_argument('--port', type=int, help='Default: 4173, or a free port if 4173 is occupied.')
    parser.add_argument('--open', action='store_true', help='Open the browser after checking the preview.')
    args = parser.parse_args()
    port = 4173 if args.port is None else args.port
    if not 0 <= port <= 65535:
        parser.error('--port must be between 0 and 65535')
    if not (root / 'index.html').is_file():
        parser.exit(1, f'Missing homepage: {root / "index.html"}\n')
    try:
        try:
            server = PreviewServer(('127.0.0.1', port), Handler)
        except OSError as exc:
            in_use = exc.errno == errno.EADDRINUSE or getattr(exc, 'winerror', None) == 10048
            if args.port is not None or not in_use:
                raise
            server = PreviewServer(('127.0.0.1', 0), Handler)
    except OSError as exc:
        parser.exit(1, f'Cannot listen on 127.0.0.1:{port}: {exc}\n')

    with server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            try:
                check_preview(server.server_port)
            except OSError as exc:
                parser.exit(1, f'Preview started but the loopback check failed: {exc}\n')
            url = f'http://127.0.0.1:{server.server_port}/'
            print(f'DeSMo preview ready at {url}', flush=True)
            if args.open:
                try:
                    opened = webbrowser.open(url)
                except webbrowser.Error:
                    opened = False
                if not opened:
                    print(f'Open this URL in a browser: {url}', flush=True)
            while worker.is_alive():
                worker.join(timeout=0.5)
        except KeyboardInterrupt:
            pass
        finally:
            server.shutdown()
            worker.join()


if __name__ == '__main__':
    main()
