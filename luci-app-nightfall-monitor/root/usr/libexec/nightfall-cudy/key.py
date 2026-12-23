"""Display a candidate Cudy SPKI pin on a trusted isolated LAN. Does not read credentials."""
import os
import re
import sys
from worker import lan_device


def main(args, *, route=lan_device, inspect=None):
    if len(args) != 1:
        return 2
    try:
        # Validate LAN scope before networking, and bind the connection to that same LAN.
        address = args[0]
        interface = route(address)
        if inspect is None:
            from transport import inspect_http_key as inspect
        pin = inspect(address, interface=interface)
        if not isinstance(pin, str) or not re.fullmatch('[a-fA-F0-9]{64}', pin):
            return 1
        print('Candidate login key (SHA-256 SPKI): ' + pin.lower())
        print('This HTTP reading alone does not authenticate the device. '
              'Compare independently on a trusted isolated wired connection before entering a password.')
        return 0
    except Exception:
        print('No confirmed on-link Cudy login key. No password was requested or sent.', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]) if os.geteuid() == 0 else 1)
