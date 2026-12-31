// The Startup command's own terminal: its size (B48), whether it's idle (B46,
// D7), and keeping the Ctrl-C typed there away from the commands it runs (B44).
import { spawnSync } from "node:child_process"

/**
 * argv, but ignoring the terminal's Ctrl-C from the start. Node gives every
 * child the default action, so ours can't be inherited; a constant script sets
 * it and becomes the command. argv stays words, never shell source.
 */
export function ignoringInterrupts(argv: string[]): string[] {
  return ["/bin/sh", "-c", `trap '' INT; exec "$@"`, "sh", ...argv]
}

export interface TerminalSize {
  rows: number
  columns: number
}

/**
 * The size of the terminal on stdin now, or undefined if it can't be read. Node
 * only knows the size as of the last SIGWINCH it handled, which can be too old.
 */
export function terminalSize(): TerminalSize | undefined {
  const [file = "", ...args] = ignoringInterrupts(["/bin/stty", "size"])
  const { status, stdout } = spawnSync(file, args, { stdio: ["inherit", "pipe", "ignore"], encoding: "utf8" })
  const size = status === 0 ? /^(\d+) (\d+)\n$/.exec(stdout) : null
  return size ? { rows: Number(size[1]), columns: Number(size[2]) } : undefined
}

// Each probe gets the process group that should be in the foreground, and exits
// with 0 only when it is, it's also the probe's own (so the terminal is ours to
// change), and nothing is typed. In canonical mode an unfinished line is hidden
// from select, so leave that mode for a moment. Nothing is read or flushed: the
// login shell must receive exactly what the user typed.
const PERL = String.raw`
use strict;
use POSIX ();
exit 1 unless $ARGV[0] == getpgrp(0) && $ARGV[0] == POSIX::tcgetpgrp(0);
my ($saved, $cbreak) = (POSIX::Termios->new, POSIX::Termios->new);
$saved->getattr(0) && $cbreak->getattr(0) or exit 1;
$cbreak->setlflag($cbreak->getlflag & ~(POSIX::ICANON() | POSIX::ECHO()));
$cbreak->setcc(POSIX::VMIN(), 1);
$cbreak->setcc(POSIX::VTIME(), 0);
$cbreak->setattr(0, POSIX::TCSANOW()) or exit 1;
vec(my $stdin = "", 0, 1) = 1;
my $typed = select($stdin, undef, undef, 0);
$saved->setattr(0, POSIX::TCSANOW()) or exit 1;
exit($typed == 0 ? 0 : 1);
`

const PYTHON = `
import os, select, sys, termios, tty
if not int(sys.argv[1]) == os.getpgrp() == os.tcgetpgrp(0):
    sys.exit(1)
saved = termios.tcgetattr(0)
try:
    tty.setcbreak(0, termios.TCSANOW)
    typed = select.select([0], [], [], 0)[0]
finally:
    termios.tcsetattr(0, termios.TCSANOW, saved)
sys.exit(1 if typed else 0)
`

const BUSY = 1

export const PERL_PROBE: readonly string[] = ["/usr/bin/perl", "-e", PERL]
export const PYTHON_PROBE: readonly string[] = ["python3", "-I", "-c", PYTHON]

/**
 * Whether the terminal on stdin is waiting for a command: `foreground`, the
 * process group Rex reports in its foreground, is ours, and the user has typed
 * nothing. False when no probe can tell.
 */
export function starterIsIdle(foreground: number, probes = [PERL_PROBE, PYTHON_PROBE]): boolean {
  for (const probe of probes) {
    const [file = "", ...args] = ignoringInterrupts([...probe, String(foreground)])
    const { status } = spawnSync(file, args, { stdio: ["inherit", "ignore", "ignore"] })
    if (status === 0 || status === BUSY) return status === 0
  }
  return false
}
