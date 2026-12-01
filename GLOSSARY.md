# IP Checker

A free public page that answers quick network questions about the visitor, a domain or an IP address.

## Checks

**Check**:
One question the page answers on request; each Check takes one input (a domain or an IP address) and returns one result.
_Avoid_: Tool, feature, function

**Domain resolve**:
A Check that lists the IPv4 and IPv6 addresses a domain points to.
_Avoid_: DNS lookup, IP lookup

**SSL check**:
A Check that answers whether a domain serves a certificate a browser would trust, yes or no.
_Avoid_: Certificate inspection, SSL validation

**Location lookup**:
A Check that tells where an IP address is: country, city and coordinates, whichever are known.
_Avoid_: Geolocation, IP lookup

**Your IP**:
The visitor's own public IP address, shown when the page opens.
_Avoid_: My IP, client IP
