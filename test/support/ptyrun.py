#!/usr/bin/env python3
"""Run one command in a new pseudo-terminal, bridged to this process's stdin and stdout.

    python3 -I ptyrun.py '{"argv": [...], "env": {...}, "cwd": "/abs", "cols": 120, "rows": 40}'

The command is a session leader with the PTY as its controlling terminal, exactly
the given environment and default signal handling, as in a Rex pane. Bytes on
stdin are its keyboard; what it writes to the terminal goes to stdout. This keeps
no screen model and answers no terminal query: terminal.ts does.

File descriptor 3, a socket or pipe from the test, takes one JSON object per line:

    {"resize": [COLS, ROWS]}   set the terminal size (the kernel sends SIGWINCH)
    {"signal": N}              send signal N to the command's process group

End of file on it means the test is gone: the command's process group is killed.
Exits with the command's status, or 128+N if signal N ended it, once everything
it wrote has been passed on. Standard library only, Python 3.9 or later.
"""
import fcntl
import json
import os
import pty
import select
import signal
import struct
import sys
import termios

STDIN, STDOUT, CONTROL = 0, 1, 3


def set_size(fd, cols, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', rows, cols, 0, 0))


def exec_command(config):
    """In the new session: never returns."""
    try:
        # Whatever this process or the test runner ignores (SIGPIPE in Python, SIGINT after `&`).
        for number in signal.valid_signals() - {signal.SIGKILL, signal.SIGSTOP}:
            signal.signal(number, signal.SIG_DFL)
        signal.pthread_sigmask(signal.SIG_SETMASK, [])
        set_size(STDIN, config['cols'], config['rows'])
        os.chdir(config['cwd'])
        os.execvpe(config['argv'][0], config['argv'], config['env'])
    except BaseException as error:
        os.write(2, ('ptyrun: cannot run %r: %s\r\n' % (config['argv'], error)).encode())
    finally:
        os._exit(127)


class Bridge:
    def __init__(self, pid, master, wakeup):
        self.pid, self.master, self.wakeup = pid, master, wakeup
        self.sources = {STDIN, CONTROL, master, wakeup}
        self.keys = b''      # input the terminal hasn't taken yet
        self.requests = b''  # an incomplete control line
        self.status = None

    def signal_group(self, number):
        if self.status is None:
            try:
                os.killpg(self.pid, number)
            except (ProcessLookupError, PermissionError):
                pass  # exiting already (macOS refuses with EPERM); reap() sees it

    def reap(self):
        if self.status is None:
            pid, status = os.waitpid(self.pid, os.WNOHANG)
            if pid:
                self.status = os.WEXITSTATUS(status) if os.WIFEXITED(status) else 128 + os.WTERMSIG(status)

    def read(self, fd):
        """What fd has now; at its end, b'' and fd is no longer watched."""
        try:
            data = os.read(fd, 65536)
        except BlockingIOError:
            return b''
        except OSError:  # EIO: nothing holds the terminal open any more
            data = b''
        if not data:
            self.sources.discard(fd)
        return data

    def control(self):
        *lines, self.requests = (self.requests + self.read(CONTROL)).split(b'\n')
        for request in map(json.loads, lines):
            if 'resize' in request:
                set_size(self.master, *request['resize'])
            else:
                self.signal_group(request['signal'])
        if CONTROL not in self.sources:
            self.signal_group(signal.SIGKILL)

    def show(self, data):
        try:
            while data:
                data = data[os.write(STDOUT, data):]
        except BrokenPipeError:
            self.sources.discard(CONTROL)
            self.signal_group(signal.SIGKILL)

    def type_keys(self):
        try:
            self.keys = self.keys[os.write(self.master, self.keys):]
        except BlockingIOError:
            pass
        except OSError:
            self.keys = b''  # the command closed its terminal

    def run(self):
        while True:
            self.reap()  # before select, so output written before the exit is still read below
            finished = self.status is not None
            writes = [self.master] if self.keys and self.master in self.sources else []
            ready, writable, _ = select.select(list(self.sources), writes, [], 0 if finished else None)
            if self.wakeup in ready:
                self.read(self.wakeup)
            if CONTROL in ready:
                self.control()
            if self.master in ready:
                self.show(self.read(self.master))
            elif finished:
                return self.status
            if STDIN in ready:
                self.keys += self.read(STDIN)
            if writable:
                self.type_keys()


def main():
    config = json.loads(sys.argv[1])
    os.set_inheritable(CONTROL, False)
    # A byte arrives on this pipe when the command exits, which interrupts select without a race.
    wakeup, notify = os.pipe()
    for fd in (wakeup, notify):
        os.set_blocking(fd, False)
    signal.set_wakeup_fd(notify)
    signal.signal(signal.SIGCHLD, lambda *_: None)
    pid, master = pty.fork()
    if pid == 0:
        exec_command(config)
    os.set_blocking(master, False)
    return Bridge(pid, master, wakeup).run()


if __name__ == '__main__':
    sys.exit(main())
